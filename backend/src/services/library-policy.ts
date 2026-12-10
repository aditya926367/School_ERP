import { Prisma } from "@prisma/client";

import { StudentError } from "./student.service";

import type { LibraryActor } from "./library-catalog.service";

// ==========================================
// LIBRARY POLICY (single source of truth)
// ==========================================
//
// Every library rule (loan days, renewals, borrowing limits, fines) is read
// from school_erp.library_settings through this file. A school that never
// saved Library Setup uses LIBRARY_DEFAULTS, which mirror the column
// defaults of library_settings in prisma/schema.prisma.
//
// Fine rules:
// - Days late = return date (or today) minus due date, never below 0.
// - Chargeable days = days late minus grace days, never below 0.
// - Late fine = chargeable days x the fine per day stored on the issue
//   when it was issued (so a later rate change does not alter old loans).
// - Maximum fine is a cap per book issue. max_fine = 0 means "no cap".
//   To stop charging fines, set fine per day to 0.
// - Grace days and maximum fine are applied when the fine is created at
//   return. Fines already created (library_book_fines rows) are final and
//   are never recalculated.
//
// The old circulation_* columns are kept in sync for backward
// compatibility but are no longer read.

export const LIBRARY_DEFAULTS = {
  library_name: "Central Library",
  open_time: "08:00",
  close_time: "16:00",
  working_days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  student_max_books: 2,
  student_loan_days: 14,
  student_max_renewals: 1,
  staff_max_books: 5,
  staff_loan_days: 30,
  staff_max_renewals: 2,
  fine_per_day: "5.00",
  grace_days: 0,
  max_fine: "500.00",
  renewal_days: 7,
} as const;

// Highest borrowing limit allowed per member type. Used by Library Setup
// validation, membership create / update validation and the service checks.
export const BORROW_LIMIT_MAX = {
  student: 50,
  staff: 100,
} as const;

export type MemberKind = keyof typeof BORROW_LIMIT_MAX;

export interface LibraryPolicy {
  student_max_books: number;
  student_loan_days: number;
  student_max_renewals: number;
  staff_max_books: number;
  staff_loan_days: number;
  staff_max_renewals: number;
  renewal_days: number;
  fine_per_day: string;
  grace_days: number;
  max_fine: string;
}

export async function getLibraryPolicy(
  tx: Prisma.TransactionClient,
  schoolId: string
): Promise<LibraryPolicy> {
  const rows = await tx.$queryRaw<LibraryPolicy[]>(
    Prisma.sql`
      SELECT
        student_max_books,
        student_loan_days,
        student_max_renewals,
        staff_max_books,
        staff_loan_days,
        staff_max_renewals,
        circulation_renewal_days AS renewal_days,
        fine_per_day::text AS fine_per_day,
        grace_days,
        max_fine::text AS max_fine
      FROM school_erp.library_settings
      WHERE school_id = ${schoolId}::uuid
    `
  );

  return rows[0] ?? {
    student_max_books: LIBRARY_DEFAULTS.student_max_books,
    student_loan_days: LIBRARY_DEFAULTS.student_loan_days,
    student_max_renewals: LIBRARY_DEFAULTS.student_max_renewals,
    staff_max_books: LIBRARY_DEFAULTS.staff_max_books,
    staff_loan_days: LIBRARY_DEFAULTS.staff_loan_days,
    staff_max_renewals: LIBRARY_DEFAULTS.staff_max_renewals,
    renewal_days: LIBRARY_DEFAULTS.renewal_days,
    fine_per_day: LIBRARY_DEFAULTS.fine_per_day,
    grace_days: LIBRARY_DEFAULTS.grace_days,
    max_fine: LIBRARY_DEFAULTS.max_fine,
  };
}

export function rulesFor(policy: LibraryPolicy, kind: MemberKind) {
  return kind === "student"
    ? {
        max_books: policy.student_max_books,
        loan_days: policy.student_loan_days,
        max_renewals: policy.student_max_renewals,
      }
    : {
        max_books: policy.staff_max_books,
        loan_days: policy.staff_loan_days,
        max_renewals: policy.staff_max_renewals,
      };
}

// ==========================================
// SQL HELPERS FOR FINE ESTIMATES
// ==========================================

// LEFT JOIN that exposes the school's settings as alias "lib_policy".
// schoolIdColumn: SQL column holding the school id, e.g. Prisma.sql`i.school_id`.
export function policyJoin(schoolIdColumn: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`
    LEFT JOIN school_erp.library_settings lib_policy
      ON lib_policy.school_id = ${schoolIdColumn}
  `;
}

const graceDaysSql = Prisma.sql`
  COALESCE(lib_policy.grace_days, ${LIBRARY_DEFAULTS.grace_days}::integer)
`;

const maxFineSql = Prisma.sql`
  COALESCE(lib_policy.max_fine, ${LIBRARY_DEFAULTS.max_fine}::numeric)
`;

// Late fine for one issue: (days late - grace days) x fine per day,
// capped at the maximum fine unless it is 0. Needs policyJoin() in the query.
export function lateFineSql(
  endDate: Prisma.Sql,
  dueDate: Prisma.Sql,
  finePerDay: Prisma.Sql
): Prisma.Sql {
  const raw = Prisma.sql`
    (
      GREATEST(
        (${endDate}) - (${dueDate}) - ${graceDaysSql},
        0
      ) * (${finePerDay})
    )
  `;

  return Prisma.sql`
    (
      CASE
        WHEN ${maxFineSql} > 0
        THEN LEAST(${raw}, ${maxFineSql})
        ELSE ${raw}
      END
    )
  `;
}

// ==========================================
// CAMPUS SCOPE
// ==========================================
//
// Library tables have no campus column: books, copies, categories,
// authors, orders, stock checks, settings and inventory reports are
// school-wide on purpose (one shared collection per school).
//
// People are campus-scoped. A member's campus is the campus of the
// student or staff record behind it. A non-admin user assigned to a
// campus (users.campus_id, else staff.campus_id) can only see or act on
// members of that campus, or members whose person has no campus set:
// member records, issue / return / renew, fines and payments, and every
// report or dashboard list that shows member details. Admins, and users
// with no campus, work across the whole school.

export async function getActorCampusId(
  tx: Prisma.TransactionClient,
  actor: LibraryActor
): Promise<string | null> {

  if (actor.roles.includes("admin")) {
    return null;
  }

  const rows = await tx.$queryRaw<{ campus_id: string | null }[]>(
    Prisma.sql`
      SELECT COALESCE(u.campus_id, sf.campus_id) AS campus_id
      FROM school_erp.users u
      LEFT JOIN school_erp.staff sf
        ON sf.school_id = u.school_id
        AND sf.user_id = u.id
      WHERE u.school_id = ${actor.schoolId}::uuid
      AND u.id = ${actor.userId}::uuid
    `
  );

  return rows[0]?.campus_id ?? null;
}

// Library members are Students and Teachers only. A teacher is a staff
// row with staff_type 'teaching' (stored as member_type 'staff').
export const LIBRARY_TEACHER_STAFF_TYPE = "teaching";

// SQL condition: the member row is a student or a teacher. Memberships of
// non-teaching staff (created before this rule) are hidden everywhere in
// the library; see scripts/library-non-teaching-cleanup.ts.
export function eligibleMemberSql(memberAlias: string): Prisma.Sql {

  const m = Prisma.raw(memberAlias);

  return Prisma.sql`(
    ${m}.member_type = 'student'
    OR (
      ${m}.member_type = 'staff'
      AND EXISTS (
        SELECT 1
        FROM school_erp.staff ef
        WHERE ef.school_id = ${m}.school_id
        AND ef.id = ${m}.staff_id
        AND ef.staff_type = ${LIBRARY_TEACHER_STAFF_TYPE}
      )
    )
  )`;
}

// SQL conditions for totals that read issues, fines or fine payments
// directly: only rows that belong to a student or teacher member.
export function eligibleIssueSql(issueAlias: string): Prisma.Sql {

  const i = Prisma.raw(issueAlias);

  return Prisma.sql`EXISTS (
    SELECT 1
    FROM school_erp.library_members em
    WHERE em.school_id = ${i}.school_id
    AND em.id = ${i}.member_id
    AND ${eligibleMemberSql("em")}
  )`;
}

export function eligibleFineSql(fineAlias: string): Prisma.Sql {

  const f = Prisma.raw(fineAlias);

  return Prisma.sql`EXISTS (
    SELECT 1
    FROM school_erp.library_book_issues efi
    WHERE efi.school_id = ${f}.school_id
    AND efi.id = ${f}.issue_id
    AND ${eligibleIssueSql("efi")}
  )`;
}

export function eligiblePaymentSql(paymentAlias: string): Prisma.Sql {

  const p = Prisma.raw(paymentAlias);

  return Prisma.sql`EXISTS (
    SELECT 1
    FROM school_erp.library_book_fines epf
    WHERE epf.school_id = ${p}.school_id
    AND epf.id = ${p}.fine_id
    AND ${eligibleFineSql("epf")}
  )`;
}

// SQL condition: the library member row `memberAlias` is visible to a
// user of `campusId`: a student or teacher member (always), on the
// user's campus (only when campusId is set).
export function memberCampusSql(
  memberAlias: string,
  campusId: string | null
): Prisma.Sql {

  if (!campusId) {
    return eligibleMemberSql(memberAlias);
  }

  const m = Prisma.raw(memberAlias);

  return Prisma.sql`(
    ${eligibleMemberSql(memberAlias)}
    AND NOT EXISTS (
      SELECT 1
      FROM school_erp.students cs
      WHERE cs.school_id = ${m}.school_id
      AND cs.id = ${m}.student_id
      AND cs.campus_id IS NOT NULL
      AND cs.campus_id <> ${campusId}::uuid
    )
    AND NOT EXISTS (
      SELECT 1
      FROM school_erp.staff cf
      WHERE cf.school_id = ${m}.school_id
      AND cf.id = ${m}.staff_id
      AND cf.campus_id IS NOT NULL
      AND cf.campus_id <> ${campusId}::uuid
    )
  )`;
}

// Refuses a member that is not a student or teacher (404: not part of the
// library), and (403) one that belongs to another campus than the actor.
export async function requireMemberInCampus(
  tx: Prisma.TransactionClient,
  actor: LibraryActor,
  memberId: string | null | undefined
): Promise<void> {

  if (!memberId) {
    return;
  }

  const campusId = await getActorCampusId(tx, actor);

  const rows = await tx.$queryRaw<{ eligible: boolean; allowed: boolean }[]>(
    Prisma.sql`
      SELECT
        ${eligibleMemberSql("m")} AS eligible,
        ${memberCampusSql("m", campusId)} AS allowed
      FROM school_erp.library_members m
      WHERE m.school_id = ${actor.schoolId}::uuid
      AND m.id = ${memberId}::uuid
    `
  );

  if (rows[0] && !rows[0].eligible) {
    throw new StudentError(
      404,
      "Library member not found. Only students and teachers are library members."
    );
  }

  if (rows[0] && !rows[0].allowed) {
    throw new StudentError(
      403,
      "This library member belongs to another campus"
    );
  }
}
