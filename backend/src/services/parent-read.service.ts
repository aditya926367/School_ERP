// Parent portal read endpoints - single-statement versions (Parent V1.1).
//
// Each function returns exactly what the shared service it replaces returns
// for the Parent portal (same fields, decimals, dates, ordering, errors and
// HTTP status codes), but reads everything in ONE SQL statement:
//   - the guardian ownership check is part of the same statement, and child
//     data is only read when it passes (CASE WHEN ... THEN ... END);
//   - nested relations are built in the database (lib/prisma-json-query.ts)
//     instead of one statement per relation;
//   - no interactive transaction: a single statement already reads one
//     consistent snapshot, and it cannot fail with Prisma P2028 ("Unable to
//     start a transaction in the given time") when the pool is busy.
// Every value is a bound parameter; identifiers come from Prisma metadata.
// The shared services are unchanged and still used by the other portals.
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import {
  countSql,
  findFirstSql,
  findManySql,
  hydrateFirst,
  hydrateMany,
  sumCountSql,
  type QueryArgs,
} from "../lib/prisma-json-query";
import { StudentError, toDate } from "./student.service";
import {
  DEFAULT_SCHOOL_TIMEZONE,
  isValidTimeZone,
  schoolDateString,
  summarizeAttendance,
} from "./attendance.service";
import { homeworkInclude } from "./homework.service";
import { formatTime, timetableInclude } from "./timetable.service";
import { examSubjectInclude } from "./exam.service";
import { formatInvoice, invoiceInclude } from "./student-fee-bill.service";
import { buildPaymentWhere, formatPayment, receiptInclude } from "./receipt.service";
import { buildReportCard, resultInclude } from "./result.service";
import { gradingInclude } from "./grading.service";
import type { AttendanceHistoryInput } from "../validations/common/attendance.validation";
import type { PersonalHomeworkQueryInput } from "../validations/common/homework.validation";
import type { PersonalTimetableQueryInput } from "../validations/common/timetable.validation";
import type { PersonalInvoiceQueryInput } from "../validations/accountant/student-fee-bill.validation";
import type { PersonalPaymentHistoryQuery } from "../validations/accountant/receipt.validation";

export type ParentReadActor = { schoolId: string; userId: string; roles: string[] };

type Row = Record<string, unknown>;

async function one(sql: Prisma.Sql): Promise<Row> {
  const rows = await prisma.$queryRaw<Row[]>(sql);
  return rows[0] ?? {};
}

// Guardian link where-conditions exactly as each replaced service had them
const activeParentUser = { status: "active", user_roles: { some: { roles: { role_code: "parent" } } } };

function linkWhere(schoolId: string, studentId: string, guardian: Record<string, unknown>) {
  return { school_id: schoolId, student_id: studentId, parents_guardians: guardian };
}

function linkedSql(where: Record<string, unknown>): Prisma.Sql {
  return Prisma.sql`(${findFirstSql("student_guardians", { where, select: { student_id: true } })} IS NOT NULL)`;
}

function requireParentRole(actor: ParentReadActor) {
  if (!actor.roles.includes("parent")) throw new StudentError(403, "Parent access required");
}

// ==========================================
// PROFILE / CHILDREN / CHILD / CALENDAR (parent.service.ts)
// ==========================================

const childrenSelect: QueryArgs["select"] = {
  is_primary: true,
  students: {
    select: {
      id: true,
      admission_no: true,
      first_name: true,
      last_name: true,
      status: true,
      photo_file_id: true,
      student_enrollments: {
        where: { status: "active", academic_years: { is_current: true } },
        select: {
          id: true,
          roll_no: true,
          academic_years: { select: { id: true, name: true } },
          classes: { select: { id: true, name: true } },
          sections: { select: { id: true, name: true } },
        },
      },
    },
  },
};

const parentInclude: QueryArgs["include"] = {
  users: { select: { id: true, username: true, full_name: true, email: true, status: true } },
  student_guardians: { select: childrenSelect },
};

function profileWhere(schoolId: string, userId: string) {
  return { school_id: schoolId, user_id: userId, users: activeParentUser };
}

export async function getMyParentProfile(schoolId: string, userId: string) {
  const args = { where: profileWhere(schoolId, userId), include: parentInclude };
  const row = await one(Prisma.sql`SELECT ${findFirstSql("parents_guardians", args)} AS parent`);
  const parent = hydrateFirst("parents_guardians", args, row.parent);
  if (!parent) throw new StudentError(404, "Parent profile is not linked to this account");
  return parent;
}

export async function getMyChildren(schoolId: string, userId: string) {
  // Same result as getMyParentProfile(...).student_guardians, without the
  // guardian's own columns
  const args = { where: profileWhere(schoolId, userId), select: { id: true, student_guardians: { select: childrenSelect } } };
  const row = await one(Prisma.sql`SELECT ${findFirstSql("parents_guardians", args)} AS parent`);
  const parent = hydrateFirst<{ student_guardians: unknown[] }>("parents_guardians", args, row.parent);
  if (!parent) throw new StudentError(404, "Parent profile is not linked to this account");
  return parent.student_guardians;
}

export async function getMyChildById(schoolId: string, userId: string, studentId: string) {
  const args = {
    where: linkWhere(schoolId, studentId, { school_id: schoolId, user_id: userId, users: activeParentUser }),
    select: childrenSelect,
  };
  const row = await one(Prisma.sql`SELECT ${findFirstSql("student_guardians", args)} AS child`);
  const child = hydrateFirst("student_guardians", args, row.child);
  if (!child) throw new StudentError(404, "Student not found");
  return child;
}

export async function getMyParentCalendar(schoolId: string, userId: string) {
  const row = await one(Prisma.sql`
    SELECT
      ${findFirstSql("parents_guardians", { where: profileWhere(schoolId, userId), select: { id: true } })} AS parent,
      (SELECT timezone FROM school_erp.schools WHERE id = ${schoolId}::uuid) AS timezone,
      (
        SELECT jsonb_build_object(
          'id', id, 'name', name, 'start_date', start_date::text,
          'end_date', end_date::text, 'status', status
        )
        FROM school_erp.academic_years
        WHERE school_id = ${schoolId}::uuid AND is_current = true
        LIMIT 1
      ) AS academic_year
  `);
  if (!row.parent) throw new StudentError(404, "Parent profile is not linked to this account");
  const value = (row.timezone as string | null) ?? null;
  const timeZone = isValidTimeZone(value) ? (value as string) : DEFAULT_SCHOOL_TIMEZONE;
  return {
    school_today: schoolDateString(timeZone),
    school_timezone: timeZone,
    academic_year: (row.academic_year as Row | null) ?? null,
  };
}

// ==========================================
// ATTENDANCE (attendance.service.getChildAttendance)
// ==========================================

export async function getChildAttendance(actor: ParentReadActor, studentId: string, filters: AttendanceHistoryInput) {
  requireParentRole(actor);
  const linkArgs = {
    where: linkWhere(actor.schoolId, studentId, { user_id: actor.userId, users: activeParentUser }),
    select: { students: { select: { id: true, first_name: true, last_name: true, admission_no: true } } },
  };
  const recordArgs = {
    where: {
      school_id: actor.schoolId,
      student_id: studentId,
      academic_year_id: filters.academic_year_id,
      attendance_date: { gte: toDate(filters.from_date), lte: toDate(filters.to_date) },
    },
    select: { id: true, student_id: true, attendance_date: true, status: true },
    orderBy: { attendance_date: "desc" },
  };
  const row = await one(Prisma.sql`
    WITH link AS (SELECT ${findFirstSql("student_guardians", linkArgs)} AS v)
    SELECT
      (SELECT v FROM link) AS link,
      CASE WHEN (SELECT v FROM link) IS NOT NULL THEN ${findManySql("student_attendance", recordArgs)} END AS records
  `);
  const child = hydrateFirst<{ students: unknown }>("student_guardians", linkArgs, row.link);
  if (!child) throw new StudentError(404, "Student not found");
  const records = hydrateMany<{ status: string }>("student_attendance", recordArgs, row.records);
  return { student: child.students, summary: summarizeAttendance(records), records };
}

// ==========================================
// HOMEWORK (homework.service.getChildHomework)
// ==========================================

export async function getChildHomework(actor: ParentReadActor, studentId: string, filters: PersonalHomeworkQueryInput) {
  requireParentRole(actor);
  const link = linkWhere(actor.schoolId, studentId, { user_id: actor.userId, users: { status: "active" } });
  const enrollmentArgs = {
    where: { school_id: actor.schoolId, student_id: studentId, academic_year_id: filters.academic_year_id, status: "active" },
    select: { section_id: true },
  };
  const homeworkArgs: QueryArgs = {
    where: {
      school_id: actor.schoolId,
      academic_year_id: filters.academic_year_id,
      section_id: Prisma.sql`(SELECT section_id FROM enr)`,
      subject_id: filters.subject_id,
      assigned_date: { lte: toDate(schoolDateString(DEFAULT_SCHOOL_TIMEZONE)) },
      status: { in: ["published", "closed"] },
    },
    include: {
      ...homeworkInclude,
      homework_submissions: {
        where: { school_id: actor.schoolId, student_id: studentId },
        include: { homework_submission_documents: true },
      },
    },
    orderBy: [{ assigned_date: "desc" }, { id: "asc" }],
  };
  const row = await one(Prisma.sql`
    WITH linked AS (SELECT ${linkedSql(link)} AS ok),
    enr AS (
      SELECT (${findFirstSql("student_enrollments", enrollmentArgs)} ->> 'section_id')::uuid AS section_id
      WHERE (SELECT ok FROM linked)
    )
    SELECT
      (SELECT ok FROM linked) AS linked,
      (SELECT section_id FROM enr) AS section_id,
      CASE WHEN (SELECT section_id FROM enr) IS NOT NULL THEN ${findManySql("homework", homeworkArgs)} END AS records
  `);
  if (!row.linked) throw new StudentError(404, "Student not found");
  if (!row.section_id) throw new StudentError(404, "Active student enrollment not found");
  const records = hydrateMany<Row & { homework_submissions: Row[] }>("homework", homeworkArgs, row.records);
  return records.map((record) => {
    const { homework_submissions, ...homework } = record;
    const submission = homework_submissions[0] ?? null;
    return { ...homework, submission_status: (submission?.status as string | undefined) ?? "pending", submission };
  });
}

// ==========================================
// TIMETABLE (timetable.service.getChildTimetable)
// ==========================================

export async function getChildTimetable(schoolId: string, userId: string, studentId: string, filters: PersonalTimetableQueryInput) {
  const link = linkWhere(schoolId, studentId, { user_id: userId, users: activeParentUser });
  const yearWhere = filters.academic_year_id
    ? Prisma.sql`school_id = ${schoolId}::uuid AND id = ${filters.academic_year_id}::uuid`
    : Prisma.sql`school_id = ${schoolId}::uuid AND is_current = true`;
  const entryArgs: QueryArgs = {
    where: {
      school_id: schoolId,
      academic_year_id: Prisma.sql`(SELECT id FROM yr)`,
      section_id: Prisma.sql`(SELECT section_id FROM enr)`,
      day_of_week: filters.day_of_week,
    },
    include: timetableInclude,
    orderBy: [{ day_of_week: "asc" }, { period_no: "asc" }],
  };
  const row = await one(Prisma.sql`
    WITH yr AS (SELECT id FROM school_erp.academic_years WHERE ${yearWhere} LIMIT 1),
    linked AS (SELECT ${linkedSql(link)} AS ok WHERE EXISTS (SELECT 1 FROM yr)),
    enr AS (
      SELECT e.section_id FROM school_erp.student_enrollments e
      WHERE (SELECT ok FROM linked)
        AND e.school_id = ${schoolId}::uuid AND e.student_id = ${studentId}::uuid
        AND e.academic_year_id = (SELECT id FROM yr) AND e.status = 'active'
      LIMIT 1
    ),
    entries AS (
      SELECT ${findManySql("timetable_entries", entryArgs)} AS v
      WHERE (SELECT section_id FROM enr) IS NOT NULL
    )
    SELECT
      EXISTS (SELECT 1 FROM yr) AS has_year,
      (SELECT ok FROM linked) AS linked,
      (SELECT section_id FROM enr) AS section_id,
      (SELECT v FROM entries) AS entries,
      (
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'id', s.id, 'first_name', s.first_name, 'last_name', s.last_name, 'staff_code', s.staff_code)), '[]'::jsonb)
        FROM school_erp.staff s
        WHERE s.school_id = ${schoolId}::uuid
          AND s.id IN (
            SELECT (e ->> 'teacher_staff_id')::uuid
            FROM jsonb_array_elements((SELECT v FROM entries)) e
            WHERE e ->> 'teacher_staff_id' IS NOT NULL
          )
      ) AS teachers
  `);
  if (!row.has_year) {
    if (filters.academic_year_id) throw new StudentError(404, "Academic year not found");
    return [];
  }
  if (!row.linked) throw new StudentError(404, "Student not found");
  if (!row.section_id) throw new StudentError(404, "Student has no active section enrollment");
  const entries = hydrateMany<Row & { start_time: Date | null; end_time: Date | null; teacher_staff_id: string | null }>(
    "timetable_entries",
    entryArgs,
    row.entries
  );
  const teacherMap = new Map((row.teachers as Row[]).map((t) => [t.id as string, t]));
  return entries.map((entry) => ({
    ...entry,
    start_time: formatTime(entry.start_time),
    end_time: formatTime(entry.end_time),
    teacher: entry.teacher_staff_id ? teacherMap.get(entry.teacher_staff_id) ?? null : null,
  }));
}

// ==========================================
// EXAM SCHEDULE (exam.service.getPersonalExamSchedule, parent branch)
// ==========================================

export async function getChildExamSchedule(actor: ParentReadActor, requestedYearId: string | undefined, childId: string) {
  const yearExpr = requestedYearId
    ? Prisma.sql`${requestedYearId}::uuid`
    : Prisma.sql`(SELECT id FROM school_erp.academic_years WHERE school_id = ${actor.schoolId}::uuid AND is_current = true LIMIT 1)`;
  const args: QueryArgs = {
    where: {
      school_id: actor.schoolId,
      exams: {
        academic_year_id: Prisma.sql`(SELECT id FROM yr)`,
        status: { in: ["scheduled", "ongoing", "completed", "published"] },
      },
      exam_results: { some: { student_id: childId } },
    },
    include: { ...examSubjectInclude, exams: { select: { id: true, name: true, exam_type: true, status: true } } },
    orderBy: [{ exam_date: "asc" }, { start_time: "asc" }],
  };
  const isParent = actor.roles.includes("parent");
  const row = await one(Prisma.sql`
    WITH yr AS (SELECT ${yearExpr} AS id),
    linked AS (
      SELECT ${linkedSql(linkWhere(actor.schoolId, childId, { user_id: actor.userId }))} AS ok
      WHERE (SELECT id FROM yr) IS NOT NULL AND ${isParent}
    )
    SELECT
      (SELECT id FROM yr) AS year_id,
      (SELECT ok FROM linked) AS linked,
      CASE WHEN (SELECT ok FROM linked) THEN ${findManySql("exam_subjects", args)} END AS rows
  `);
  if (!row.year_id) return [];
  if (!isParent) throw new StudentError(403, "Parent access required");
  if (!row.linked) throw new StudentError(404, "Child not found");
  return hydrateMany("exam_subjects", args, row.rows);
}

// ==========================================
// FEE BILLS (student-fee-bill.service: getPersonalInvoices / ById / getFeeChallan)
// ==========================================

function financeLink(actor: ParentReadActor, childId: string) {
  return linkedSql(linkWhere(actor.schoolId, childId, { user_id: actor.userId, users: { status: "active" } }));
}

type InvoiceRecord = Parameters<typeof formatInvoice>[0];

export async function getChildInvoices(actor: ParentReadActor, filters: PersonalInvoiceQueryInput, childId: string) {
  requireParentRole(actor);
  const merged = { ...filters, student_id: childId } as PersonalInvoiceQueryInput & {
    student_id: string;
    assignment_id?: string;
    search?: string;
  };
  const where: Record<string, unknown> = {
    school_id: actor.schoolId,
    student_id: merged.student_id,
    academic_year_id: merged.academic_year_id,
    assignment_id: merged.assignment_id,
    status: merged.status,
  };
  if (merged.search) {
    where.OR = [
      { invoice_no: { contains: merged.search, mode: "insensitive" } },
      { students: { admission_no: { contains: merged.search, mode: "insensitive" } } },
    ];
  }
  const args: QueryArgs = {
    where,
    include: invoiceInclude,
    skip: (merged.page - 1) * merged.limit,
    take: merged.limit,
    orderBy: [{ invoice_date: "desc" }, { id: "asc" }],
  };
  const row = await one(Prisma.sql`
    WITH linked AS (SELECT ${financeLink(actor, childId)} AS ok)
    SELECT
      (SELECT ok FROM linked) AS linked,
      CASE WHEN (SELECT ok FROM linked) THEN ${findManySql("student_invoices", args)} END AS records,
      CASE WHEN (SELECT ok FROM linked) THEN ${countSql("student_invoices", where)} END AS total
  `);
  if (!row.linked) throw new StudentError(404, "Student not found");
  const total = Number(row.total);
  return {
    invoices: hydrateMany<InvoiceRecord>("student_invoices", args, row.records).map(formatInvoice),
    pagination: { page: merged.page, limit: merged.limit, total, totalPages: Math.ceil(total / merged.limit) },
  };
}

async function loadChildInvoice(actor: ParentReadActor, invoiceId: string, childId: string, withSchool: boolean) {
  requireParentRole(actor);
  const args: QueryArgs = {
    where: { school_id: actor.schoolId, id: invoiceId, student_id: childId },
    include: invoiceInclude,
  };
  const row = await one(Prisma.sql`
    WITH linked AS (SELECT ${financeLink(actor, childId)} AS ok)
    SELECT
      (SELECT ok FROM linked) AS linked,
      CASE WHEN (SELECT ok FROM linked) THEN ${findFirstSql("student_invoices", args)} END AS invoice,
      ${withSchool
        ? Prisma.sql`CASE WHEN (SELECT ok FROM linked) THEN (
            SELECT jsonb_build_object('id', id, 'name', name, 'address', address, 'phone', phone,
              'email', email, 'logo_url', logo_url, 'currency', currency)
            FROM school_erp.schools WHERE id = ${actor.schoolId}::uuid) END`
        : Prisma.sql`NULL`} AS school
  `);
  if (!row.linked) throw new StudentError(404, "Student not found");
  const invoice = hydrateFirst<InvoiceRecord>("student_invoices", args, row.invoice);
  if (!invoice) throw new StudentError(404, "Student invoice not found");
  return { invoice, school: (row.school as Row | null) ?? null };
}

export async function getChildInvoiceById(actor: ParentReadActor, invoiceId: string, childId: string) {
  const { invoice } = await loadChildInvoice(actor, invoiceId, childId, false);
  return formatInvoice(invoice);
}

export async function getChildFeeChallan(actor: ParentReadActor, invoiceId: string, childId: string) {
  const { invoice, school } = await loadChildInvoice(actor, invoiceId, childId, true);
  const formatted = formatInvoice(invoice);
  if (formatted.payment_status === "cancelled" || formatted.payment_status === "inconsistent") {
    throw new StudentError(409, "Challan cannot be generated");
  }
  return {
    challan_no: `CH-${invoice.invoice_no}`,
    invoice_id: invoice.id,
    invoice_no: invoice.invoice_no,
    school,
    student: invoice.students,
    academic_year: invoice.academic_years,
    billing_cycle: invoice.billing_cycle,
    period_start: invoice.period_start,
    period_end: invoice.period_end,
    due_date: invoice.due_date,
    items: invoice.invoice_items,
    subtotal: formatted.subtotal,
    discount_amount: formatted.discount_amount,
    fine_amount: formatted.fine_amount,
    total_amount: formatted.total_amount,
    paid_amount: formatted.paid_amount,
    amount_payable: formatted.outstanding_amount,
    payment_status: formatted.payment_status,
    is_overdue: formatted.is_overdue,
    generated_at: new Date(),
  };
}

// ==========================================
// PAYMENTS (receipt.service: getPersonalPaymentHistory / getPersonalReceipt)
// ==========================================

type PaymentRecord = Parameters<typeof formatPayment>[0];

export async function getChildPaymentHistory(actor: ParentReadActor, filters: PersonalPaymentHistoryQuery, childId: string) {
  requireParentRole(actor);
  const merged = { ...filters, student_id: childId, status: "success" } as Parameters<typeof buildPaymentWhere>[1];
  const where = buildPaymentWhere(actor.schoolId, merged, true) as Record<string, unknown>;
  const args: QueryArgs = {
    where,
    include: receiptInclude,
    skip: (merged.page - 1) * merged.limit,
    take: merged.limit,
    orderBy: [{ payment_date: "desc" }, { created_at: "desc" }, { id: "asc" }],
  };
  const successful = { AND: [where, { status: "success" }] };
  const row = await one(Prisma.sql`
    WITH linked AS (SELECT ${financeLink(actor, childId)} AS ok)
    SELECT
      (SELECT ok FROM linked) AS linked,
      CASE WHEN (SELECT ok FROM linked) THEN ${findManySql("fee_payments", args)} END AS payments,
      CASE WHEN (SELECT ok FROM linked) THEN ${countSql("fee_payments", where)} END AS total,
      CASE WHEN (SELECT ok FROM linked) THEN ${sumCountSql("fee_payments", successful, "amount")} END AS summary
  `);
  if (!row.linked) throw new StudentError(404, "Student not found");
  const summary = (row.summary as { sum: string | null; count: number } | null) ?? { sum: null, count: 0 };
  const total = Number(row.total);
  return {
    summary: {
      total_collected: (summary.sum !== null ? new Prisma.Decimal(summary.sum) : new Prisma.Decimal(0)).toFixed(2),
      successful_payment_count: summary.count,
    },
    payments: hydrateMany<PaymentRecord>("fee_payments", args, row.payments).map((p) => formatPayment(p, true)),
    pagination: { page: merged.page, limit: merged.limit, total, totalPages: Math.ceil(total / merged.limit) },
  };
}

export async function getChildReceipt(actor: ParentReadActor, paymentId: string, childId: string) {
  requireParentRole(actor);
  const args: QueryArgs = {
    where: { id: paymentId, school_id: actor.schoolId, student_id: childId },
    include: receiptInclude,
  };
  const row = await one(Prisma.sql`
    WITH linked AS (SELECT ${financeLink(actor, childId)} AS ok),
    pay AS (SELECT ${findFirstSql("fee_payments", args)} AS v WHERE (SELECT ok FROM linked))
    SELECT
      (SELECT ok FROM linked) AS linked,
      (SELECT v FROM pay) AS payment,
      CASE WHEN (SELECT v FROM pay) IS NOT NULL THEN (
        SELECT jsonb_build_object('id', id, 'name', name, 'school_code', school_code, 'address', address,
          'phone', phone, 'email', email, 'logo_url', logo_url, 'currency', currency)
        FROM school_erp.schools WHERE id = ${actor.schoolId}::uuid) END AS school,
      (
        SELECT u.full_name FROM school_erp.users u
        WHERE u.school_id = ${actor.schoolId}::uuid
          AND u.id = ((SELECT v FROM pay) ->> 'collected_by_user_id')::uuid
        LIMIT 1
      ) AS collected_by
  `);
  if (!row.linked) throw new StudentError(404, "Student not found");
  const payment = hydrateFirst<PaymentRecord>("fee_payments", args, row.payment);
  if (!payment) throw new StudentError(404, "Payment not found");
  if (payment.status !== "success") throw new StudentError(409, "Receipt is available only for successful payments");
  if (!row.school) throw new StudentError(404, "School not found");
  return {
    document_type: "fee_receipt",
    school: row.school,
    ...formatPayment(payment, true),
    collected_by: (row.collected_by as string | null) ?? null,
    generated_at: new Date(),
  };
}

// ==========================================
// RESULTS (result.service: getPersonalResults / getPersonalReportCard, parent branch)
// ==========================================

function resultLink(actor: ParentReadActor, childId: string) {
  return linkedSql(linkWhere(actor.schoolId, childId, { user_id: actor.userId }));
}

export async function getChildResults(actor: ParentReadActor, academicYearId: string, childId: string) {
  requireParentRole(actor);
  const args: QueryArgs = {
    where: {
      school_id: actor.schoolId,
      academic_year_id: academicYearId,
      status: "published",
      published_at: { not: null },
      exam_subjects: { some: { exam_results: { some: { student_id: childId, published_at: { not: null } } } } },
    },
    orderBy: { start_date: "desc" },
  };
  const row = await one(Prisma.sql`
    WITH linked AS (SELECT ${resultLink(actor, childId)} AS ok)
    SELECT
      (SELECT ok FROM linked) AS linked,
      CASE WHEN (SELECT ok FROM linked) THEN ${findManySql("exams", args)} END AS exams
  `);
  if (!row.linked) throw new StudentError(404, "Student not found");
  return hydrateMany("exams", args, row.exams);
}

export async function getChildReportCard(actor: ParentReadActor, examId: string, childId: string) {
  requireParentRole(actor);
  const examArgs: QueryArgs = { where: { school_id: actor.schoolId, id: examId } };
  const scaleArgs: QueryArgs = {
    where: { school_id: actor.schoolId, id: Prisma.sql`((SELECT v FROM ex) ->> 'grading_scale_id')::uuid` },
    include: gradingInclude,
  };
  const recordArgs: QueryArgs = {
    where: {
      school_id: actor.schoolId,
      student_id: childId,
      published_at: { not: null },
      exam_subjects: { exam_id: examId },
    },
    include: resultInclude,
  };
  const row = await one(Prisma.sql`
    WITH linked AS (SELECT ${resultLink(actor, childId)} AS ok),
    ex AS (SELECT ${findFirstSql("exams", examArgs)} AS v WHERE (SELECT ok FROM linked)),
    usable AS (
      SELECT (
        (SELECT v FROM ex) ->> 'status' = 'published'
        AND (SELECT v FROM ex) ->> 'published_at' IS NOT NULL
        AND (SELECT v FROM ex) ->> 'grading_scale_id' IS NOT NULL
      ) AS ok
    ),
    sc AS (SELECT ${findFirstSql("grading_scales", scaleArgs)} AS v WHERE (SELECT ok FROM usable))
    SELECT
      (SELECT ok FROM linked) AS linked,
      (SELECT v FROM ex) AS exam,
      (SELECT v FROM sc) AS scale,
      CASE WHEN (SELECT v FROM sc) IS NOT NULL THEN ${findManySql("exam_results", recordArgs)} END AS records
  `);
  if (!row.linked) throw new StudentError(404, "Student not found");
  const exam = hydrateFirst<{ status: string; published_at: Date | null; grading_scale_id: string | null }>("exams", examArgs, row.exam);
  if (!exam) throw new StudentError(404, "Examination not found");
  if (exam.status !== "published" || !exam.published_at || !exam.grading_scale_id) {
    throw new StudentError(404, "Published result not found");
  }
  const scale = hydrateFirst<{ grading_scale_items: Parameters<typeof buildReportCard>[1] }>("grading_scales", scaleArgs, row.scale);
  if (!scale) throw new StudentError(404, "Grading scale not found");
  const records = hydrateMany<Parameters<typeof buildReportCard>[0][number]>("exam_results", recordArgs, row.records);
  return { exam, report_card: buildReportCard(records, scale.grading_scale_items) };
}
