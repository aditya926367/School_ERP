
import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import {
  loadFeatureAccess,
  whenEnabled,
} from "../utils/feature-access";
import type {
  FeatureAccess,
} from "../utils/feature-access";

import {
  resolveDashboardYear,
} from "./admin-dashboard.service";

import type {
  DashboardYear,
} from "./admin-dashboard.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  StudentDashboardQuery,
} from "../validations/student/student-dashboard.validation";

export interface DashboardStudent {
  id: string;
  admission_no: string;
  full_name: string;
  status: string;
  campus_id: string | null;
  photo_file_id: string | null;
}

export interface DashboardEnrollment {
  id: string;
  class_id: string;
  class_name: string;
  section_id: string | null;
  section_name: string | null;
  roll_no: string | null;
  status: string;
  class_teacher_name: string | null;
}

// Modules shown on the student / parent dashboard
export const STUDENT_DASHBOARD_FEATURES = [
  "ATTENDANCE",
  "TIMETABLE",
  "HOMEWORK",
  "EXAMINATION",
  "FEES",
  "AWARD",
  "CERTIFICATE",
  "HOLIDAY",
  "ANNOUNCEMENT",
  "NOTICE",
  "MESSAGING",
  "NOTIFICATION",
] as const;

export type StudentDashboardFeatures = FeatureAccess<
  typeof STUDENT_DASHBOARD_FEATURES[number]
>;

const today = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

const studentFields = Prisma.sql`
  st.id,
  st.admission_no,
  CONCAT_WS(
    ' ',
    st.first_name,
    st.last_name
  ) AS full_name,
  st.status,
  st.campus_id,
  st.photo_file_id
`;

// 1. Validate student access

export async function requireDashboardStudent(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor,
  portal: "student" | "parent",
  studentId?: string
): Promise<DashboardStudent> {

  if (!actor.roles.includes(portal)) {
    throw new StudentError(
      403,
      "Student dashboard access denied"
    );
  }

  const accessCondition =
    portal === "student"
      ? Prisma.sql`
          st.user_id = ${actor.userId}::uuid
        `
      : Prisma.sql`
          EXISTS (
            SELECT 1

            FROM school_erp.student_guardians sg

            JOIN school_erp.parents_guardians pg
              ON pg.school_id = sg.school_id
              AND pg.id = sg.guardian_id

            WHERE sg.school_id = st.school_id
              AND sg.student_id = st.id
              AND pg.user_id = ${actor.userId}::uuid
          )
        `;

  const rows = await tx.$queryRaw<
    DashboardStudent[]
  >(Prisma.sql`
    SELECT ${studentFields}

    FROM school_erp.students st

    WHERE st.school_id = ${actor.schoolId}::uuid
      AND st.status = 'active'

      AND ${accessCondition}

      ${
        studentId
          ? Prisma.sql`
              AND st.id = ${studentId}::uuid
            `
          : Prisma.empty
      }

    ORDER BY st.id

    LIMIT 1
  `);

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Authorized active student profile not found"
    );
  }

  return rows[0];
}

// 2. Get current enrollment

async function getDashboardEnrollment(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  yearId: string | null
): Promise<DashboardEnrollment | null> {

  if (!yearId) {
    return null;
  }

  const rows = await tx.$queryRaw<
    DashboardEnrollment[]
  >(Prisma.sql`
    SELECT
      e.id,
      e.class_id,
      c.name AS class_name,

      e.section_id,
      sec.name AS section_name,

      e.roll_no,
      e.status,

      CASE
        WHEN t.id IS NOT NULL
        THEN CONCAT_WS(
          ' ',
          t.first_name,
          t.last_name
        )
        ELSE NULL
      END AS class_teacher_name

    FROM school_erp.student_enrollments e

    JOIN school_erp.classes c
      ON c.school_id = e.school_id
      AND c.id = e.class_id
      AND c.status = 'active'

    LEFT JOIN school_erp.sections sec
      ON sec.school_id = e.school_id
      AND sec.id = e.section_id
      AND sec.class_id = e.class_id
      AND sec.status = 'active'

    LEFT JOIN school_erp.staff t
      ON t.school_id = sec.school_id
      AND t.id = sec.class_teacher_staff_id
      AND t.status = 'active'
      AND t.staff_type = 'teaching'

    WHERE e.school_id = ${schoolId}::uuid
      AND e.student_id = ${studentId}::uuid
      AND e.academic_year_id = ${yearId}::uuid
      AND e.status = 'active'
      AND (
        e.section_id IS NULL
        OR sec.id IS NOT NULL
      )

    LIMIT 1
  `);

  return rows[0] ?? null;
}

// 3. Personal communication dashboard

export async function getDashboardCommunication(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor,
  portal: "student" | "parent",
  student: DashboardStudent | null,
  enrollment: DashboardEnrollment | null,
  yearId: string | null,
  limit: number,
  features: StudentDashboardFeatures
) {

  if (!actor.roles.includes(portal)) {
    throw new StudentError(403, "Access denied");
  }

  const schoolId = actor.schoolId;
  const classId = enrollment?.class_id ?? null;
  const sectionId = enrollment?.section_id ?? null;

  const counts = await tx.$queryRaw<
    {
      unread_messages: number;
      unread_notifications: number;
    }[]
  >(Prisma.sql`
    SELECT
      ${features.MESSAGING ? Prisma.sql`(
        SELECT COUNT(*)::integer

        FROM school_erp.messages

        WHERE school_id = ${schoolId}::uuid
          AND receiver_user_id = ${actor.userId}::uuid
          AND is_read = false
      )` : Prisma.sql`0`} AS unread_messages,

      ${features.NOTIFICATION ? Prisma.sql`(
        SELECT COUNT(*)::integer

        FROM school_erp.notifications

        WHERE school_id = ${schoolId}::uuid
          AND user_id = ${actor.userId}::uuid
          AND is_read = false
      )` : Prisma.sql`0`} AS unread_notifications
  `);

  const announcements = await whenEnabled(features.ANNOUNCEMENT, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        id,
        title,
        content,
        priority,
        published_at

      FROM school_erp.announcements

      WHERE school_id = ${schoolId}::uuid
        AND status = 'published'

        AND target_audience IN (
          'all',
          ${portal},
          'students_parents'
        )

        AND published_at <= CURRENT_TIMESTAMP

        AND (
          expires_at IS NULL
          OR expires_at > CURRENT_TIMESTAMP
        )

        AND (
          academic_year_id IS NULL
          OR academic_year_id = ${yearId}::uuid
        )

        AND (
          (
            class_id IS NULL
            AND section_id IS NULL
          )

          OR

          (
            ${student?.id ?? null}::uuid IS NOT NULL
            AND class_id = ${classId}::uuid

            AND (
              section_id IS NULL
              OR section_id = ${sectionId}::uuid
            )
          )
        )

      ORDER BY published_at DESC, id

      LIMIT ${limit}
    `
  ), []);

  const notices = await whenEnabled(features.NOTICE, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        id,
        reference_no,
        title,
        notice_type,
        priority,
        published_at

      FROM school_erp.notices

      WHERE school_id = ${schoolId}::uuid
        AND status = 'published'

        AND target_audience IN (
          'all',
          ${portal},
          'students_parents'
        )

        AND published_at <= CURRENT_TIMESTAMP

        AND (
          expires_at IS NULL
          OR expires_at > CURRENT_TIMESTAMP
        )

      ORDER BY published_at DESC, id

      LIMIT ${limit}
    `
  ), []);

  const notifications = await whenEnabled(features.NOTIFICATION, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        id,
        title,
        body,
        notification_type,
        reference_id,
        is_read,
        created_at

      FROM school_erp.notifications

      WHERE school_id = ${schoolId}::uuid
        AND user_id = ${actor.userId}::uuid

      ORDER BY created_at DESC, id

      LIMIT ${limit}
    `
  ), []);

  return {
    summary: counts[0] ?? {
      unread_messages: 0,
      unread_notifications: 0,
    },

    recent_announcements: announcements,
    recent_notices: notices,
    recent_notifications: notifications,
  };
}

// 4. Shared student dashboard data

export async function getStudentDashboardData(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor,
  portal: "student" | "parent",
  year: DashboardYear | null,
  limit: number,
  features: StudentDashboardFeatures,
  studentId?: string
) {

  const student = await requireDashboardStudent(
    tx,
    actor,
    portal,
    studentId
  );

  const schoolId = actor.schoolId;
  const yearId = year?.id ?? null;

  const enrollment = await getDashboardEnrollment(
    tx,
    schoolId,
    student.id,
    yearId
  );

  const sectionId = enrollment?.section_id ?? null;

  // Attendance summary

  const attendance = await whenEnabled(features.ATTENDANCE, () => tx.$queryRaw<
    Record<string, unknown>[]
  >(Prisma.sql`
    SELECT
      COUNT(*)::integer AS recorded_days,

      COUNT(*) FILTER (
        WHERE status = 'present'
      )::integer AS present_days,

      COUNT(*) FILTER (
        WHERE status = 'absent'
      )::integer AS absent_days,

      COUNT(*) FILTER (
        WHERE status = 'late'
      )::integer AS late_days,

      COUNT(*) FILTER (
        WHERE status = 'leave'
      )::integer AS leave_days,

      ROUND(
        100.0 * COUNT(*) FILTER (
          WHERE status IN ('present', 'late')
        )
        / NULLIF(
          COUNT(*) FILTER (
            WHERE status IN (
              'present',
              'late',
              'absent'
            )
          ),
          0
        ),
        2
      )::float8 AS attendance_percentage

    FROM school_erp.student_attendance

    WHERE school_id = ${schoolId}::uuid
      AND student_id = ${student.id}::uuid
      AND academic_year_id = ${yearId}::uuid
      AND attendance_date <= ${today}
  `), [{ recorded_days: 0, present_days: 0, absent_days: 0, late_days: 0, leave_days: 0, attendance_percentage: null }]);

  const recentAttendance = await whenEnabled(features.ATTENDANCE, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        attendance_date::text AS attendance_date,
        status

      FROM school_erp.student_attendance

      WHERE school_id = ${schoolId}::uuid
        AND student_id = ${student.id}::uuid
        AND academic_year_id = ${yearId}::uuid
        AND attendance_date <= ${today}

      ORDER BY attendance_date DESC

      LIMIT ${limit}
    `
  ), []);

  // Today's timetable

  const timetable = await whenEnabled(features.TIMETABLE, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        t.id,
        t.period_no,
        t.period_type,
        t.title,
        t.start_time::text,
        t.end_time::text,
        t.room_no,

        sub.name AS subject_name,

        CASE
          WHEN staff.id IS NOT NULL

          THEN CONCAT_WS(
            ' ',
            staff.first_name,
            staff.last_name
          )

          ELSE NULL
        END AS teacher_name

      FROM school_erp.timetable_entries t

      LEFT JOIN school_erp.subjects sub
        ON sub.school_id = t.school_id
        AND sub.id = t.subject_id

      LEFT JOIN school_erp.staff staff
        ON staff.school_id = t.school_id
        AND staff.id = t.teacher_staff_id
        AND staff.status = 'active'

      WHERE t.school_id = ${schoolId}::uuid
        AND t.academic_year_id = ${yearId}::uuid
        AND t.section_id = ${sectionId}::uuid

        AND t.day_of_week =
          EXTRACT(ISODOW FROM ${today})::integer

      ORDER BY
        t.start_time NULLS LAST,
        t.period_no
    `
  ), []);

  // Homework summary

  const homeworkSummary = await whenEnabled(features.HOMEWORK, () => tx.$queryRaw<
    Record<string, unknown>[]
  >(Prisma.sql`
    SELECT
      COUNT(*)::integer AS total_homework,

      COUNT(*) FILTER (
        WHERE h.status = 'published'

          AND (
            hs.id IS NULL
            OR hs.status = 'pending'
          )

          AND (
            h.due_date IS NULL
            OR h.due_date >= ${today}
          )
      )::integer AS pending_homework,

      COUNT(*) FILTER (
        WHERE hs.status = 'submitted'
      )::integer AS submitted_homework,

      COUNT(*) FILTER (
        WHERE hs.status = 'evaluated'
      )::integer AS evaluated_homework,

      COUNT(*) FILTER (
        WHERE (
          hs.id IS NULL
          OR hs.status = 'pending'
        )

        AND h.due_date < ${today}
      )::integer AS overdue_homework

    FROM school_erp.homework h

    LEFT JOIN school_erp.homework_submissions hs
      ON hs.school_id = h.school_id
      AND hs.homework_id = h.id
      AND hs.student_id = ${student.id}::uuid

    WHERE h.school_id = ${schoolId}::uuid
      AND h.academic_year_id = ${yearId}::uuid
      AND h.section_id = ${sectionId}::uuid

      AND h.status IN (
        'published',
        'closed'
      )

      AND h.assigned_date <= ${today}
  `), [{ total_homework: 0, pending_homework: 0, submitted_homework: 0, evaluated_homework: 0, overdue_homework: 0 }]);

  const recentHomework = await whenEnabled(features.HOMEWORK, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        h.id,
        h.title,
        h.assigned_date,
        h.due_date,
        h.status AS homework_status,
        h.max_marks::text,

        sub.name AS subject_name,

        COALESCE(
          hs.status,
          'pending'
        ) AS submission_status,

        CASE
          WHEN hs.status = 'evaluated'
          THEN hs.marks::text
          ELSE NULL
        END AS marks,

        CASE
          WHEN hs.status = 'evaluated'
          THEN hs.feedback
          ELSE NULL
        END AS feedback

      FROM school_erp.homework h

      JOIN school_erp.subjects sub
        ON sub.school_id = h.school_id
        AND sub.id = h.subject_id

      LEFT JOIN school_erp.homework_submissions hs
        ON hs.school_id = h.school_id
        AND hs.homework_id = h.id
        AND hs.student_id = ${student.id}::uuid

      WHERE h.school_id = ${schoolId}::uuid
        AND h.academic_year_id = ${yearId}::uuid
        AND h.section_id = ${sectionId}::uuid
        AND h.status IN ('published', 'closed')
        AND h.assigned_date <= ${today}

      ORDER BY
        h.assigned_date DESC,
        h.id

      LIMIT ${limit}
    `
  ), []);

  // Upcoming examinations

  const upcomingExams = await whenEnabled(features.EXAMINATION, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        ex.id AS exam_id,
        ex.name AS exam_name,

        es.id AS exam_subject_id,
        sub.name AS subject_name,

        es.exam_date,
        es.start_time::text,
        es.end_time::text,
        es.room_no,
        es.max_marks::text

      FROM school_erp.exam_subjects es

      JOIN school_erp.exams ex
        ON ex.school_id = es.school_id
        AND ex.id = es.exam_id

      JOIN school_erp.subjects sub
        ON sub.school_id = es.school_id
        AND sub.id = es.subject_id

      WHERE es.school_id = ${schoolId}::uuid
        AND ex.academic_year_id = ${yearId}::uuid
        AND es.section_id = ${sectionId}::uuid

        AND ex.status IN (
          'scheduled',
          'ongoing'
        )

        AND es.exam_date >= ${today}

        AND EXISTS (
          SELECT 1

          FROM school_erp.exam_results r

          WHERE r.school_id = es.school_id
            AND r.exam_subject_id = es.id
            AND r.student_id = ${student.id}::uuid
        )

      ORDER BY es.exam_date, es.start_time, es.id

      LIMIT ${limit}
    `
  ), []);

  // Published examination performance

  const recentResults = await whenEnabled(features.EXAMINATION, () => tx.$queryRaw(
    Prisma.sql`
      WITH expected_subjects AS (
        SELECT
          es.exam_id,
          es.section_id,
          COUNT(*)::integer AS subject_count

        FROM school_erp.exam_subjects es

        JOIN school_erp.exams ex
          ON ex.school_id = es.school_id
          AND ex.id = es.exam_id

        WHERE es.school_id = ${schoolId}::uuid
          AND ex.academic_year_id = ${yearId}::uuid
          AND ex.status = 'published'

        GROUP BY es.exam_id, es.section_id
      ),

      results AS (
        SELECT
          ex.id AS exam_id,
          ex.name AS exam_name,
          ex.published_at,

          es.section_id,

          COUNT(*)::integer AS subject_count,

          SUM(es.max_marks) AS maximum_marks,

          SUM(
            CASE
              WHEN r.attendance_status = 'absent'
              THEN 0
              ELSE r.marks_obtained
            END
          ) AS obtained_marks,

          BOOL_AND(
            r.attendance_status = 'absent'

            OR (
              r.attendance_status = 'present'
              AND r.marks_obtained IS NOT NULL
            )
          ) AS evaluated,

          BOOL_AND(
            r.attendance_status = 'present'
            AND COALESCE(
              r.marks_obtained >= es.pass_marks,
              false
            )
          ) AS all_passed

        FROM school_erp.exam_results r

        JOIN school_erp.exam_subjects es
          ON es.school_id = r.school_id
          AND es.id = r.exam_subject_id

        JOIN school_erp.exams ex
          ON ex.school_id = es.school_id
          AND ex.id = es.exam_id

        WHERE r.school_id = ${schoolId}::uuid
          AND r.student_id = ${student.id}::uuid
          AND ex.academic_year_id = ${yearId}::uuid
          AND ex.status = 'published'
          AND r.published_at IS NOT NULL

        GROUP BY
          ex.id,
          ex.name,
          ex.published_at,
          es.section_id
      )

      SELECT
        r.exam_id,
        r.exam_name,
        r.section_id,
        r.subject_count,
        r.published_at,

        r.maximum_marks::text,
        r.obtained_marks::text,

        CASE
          WHEN r.evaluated
            AND r.subject_count = e.subject_count

          THEN ROUND(
            100.0 * r.obtained_marks
              / NULLIF(r.maximum_marks, 0),
            2
          )::float8

          ELSE NULL
        END AS percentage,

        CASE
          WHEN NOT r.evaluated
            OR r.subject_count <> e.subject_count

          THEN 'incomplete'

          WHEN r.all_passed
          THEN 'pass'

          ELSE 'fail'
        END AS result_status

      FROM results r

      JOIN expected_subjects e
        ON e.exam_id = r.exam_id
        AND e.section_id = r.section_id

      ORDER BY
        r.published_at DESC NULLS LAST,
        r.exam_id,
        r.section_id

      LIMIT ${limit}
    `
  ), []);

  // Fee outstanding calculation

  const invoiceBalances = Prisma.sql`
    WITH allocations AS (
      SELECT
        pa.invoice_id,
        SUM(pa.amount) AS paid_amount

      FROM school_erp.payment_allocations pa

      JOIN school_erp.fee_payments fp
        ON fp.school_id = pa.school_id
        AND fp.id = pa.payment_id

      WHERE pa.school_id = ${schoolId}::uuid
        AND fp.student_id = ${student.id}::uuid
        AND fp.status = 'success'

      GROUP BY pa.invoice_id
    ),

    balances AS (
      SELECT
        i.id,
        i.invoice_no,
        i.invoice_date,
        i.due_date,
        i.status,
        i.total_amount,

        COALESCE(
          a.paid_amount,
          0
        ) AS paid_amount,

        GREATEST(
          i.total_amount -
            COALESCE(a.paid_amount, 0),
          0
        ) AS outstanding_amount

      FROM school_erp.student_invoices i

      LEFT JOIN allocations a
        ON a.invoice_id = i.id

      WHERE i.school_id = ${schoolId}::uuid
        AND i.student_id = ${student.id}::uuid
        AND i.academic_year_id = ${yearId}::uuid
        AND i.status NOT IN (
          'cancelled',
          'void',
          'draft'
        )
    )
  `;

  const finance = await whenEnabled(features.FEES, () => tx.$queryRaw<
    Record<string, unknown>[]
  >(Prisma.sql`
    ${invoiceBalances}

    SELECT
      COUNT(*)::integer AS total_invoices,

      COALESCE(
        SUM(total_amount),
        0
      )::text AS total_billed,

      COALESCE(
        SUM(paid_amount),
        0
      )::text AS total_paid,

      COALESCE(
        SUM(outstanding_amount),
        0
      )::text AS total_outstanding,

      COALESCE(
        SUM(outstanding_amount) FILTER (
          WHERE due_date < ${today}
        ),
        0
      )::text AS overdue_amount,

      COUNT(*) FILTER (
        WHERE outstanding_amount > 0
      )::integer AS pending_invoices

    FROM balances
  `), [{ total_invoices: 0, total_billed: "0", total_paid: "0", total_outstanding: "0", overdue_amount: "0", pending_invoices: 0 }]);

  const pendingFees = await whenEnabled(features.FEES, () => tx.$queryRaw(
    Prisma.sql`
      ${invoiceBalances}

      SELECT
        id,
        invoice_no,
        invoice_date,
        due_date,
        status,
        total_amount::text,
        paid_amount::text,
        outstanding_amount::text

      FROM balances

      WHERE outstanding_amount > 0

      ORDER BY due_date NULLS LAST, id

      LIMIT ${limit}
    `
  ), []);

  // Awards and achievements

  const awards = await whenEnabled(features.AWARD, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        id,
        title,
        category,
        award_date,
        achievement_level,
        position

      FROM school_erp.student_awards

      WHERE school_id = ${schoolId}::uuid
        AND student_id = ${student.id}::uuid
        AND academic_year_id = ${yearId}::uuid
        AND status = 'published'

      ORDER BY award_date DESC, id

      LIMIT ${limit}
    `
  ), []);

  // Finalized certificates

  const certificates = await whenEnabled(features.CERTIFICATE, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        id,
        certificate_no,
        certificate_title,
        certificate_type,
        issue_date

      FROM school_erp.issued_certificates

      WHERE school_id = ${schoolId}::uuid
        AND student_id = ${student.id}::uuid
        AND academic_year_id = ${yearId}::uuid
        AND is_locked = true
        AND revoked_at IS NULL
        AND rendered_body IS NOT NULL

      ORDER BY issue_date DESC, id

      LIMIT ${limit}
    `
  ), []);

  // Upcoming holidays

  const holidays = await whenEnabled(features.HOLIDAY, () => tx.$queryRaw(
    Prisma.sql`
      SELECT
        id,
        title,
        holiday_date,
        end_date,
        holiday_type

      FROM school_erp.holidays

      WHERE school_id = ${schoolId}::uuid

        AND (
          academic_year_id IS NULL
          OR academic_year_id = ${yearId}::uuid
        )

        AND COALESCE(
          end_date,
          holiday_date
        ) >= ${today}

      ORDER BY holiday_date, id

      LIMIT ${limit}
    `
  ), []);

  const settings = await tx.$queryRaw<
    { threshold: number }[]
  >(Prisma.sql`
    SELECT
      minimum_attendance_percentage::float8
        AS threshold

    FROM school_erp.system_settings

    WHERE school_id = ${schoolId}::uuid
  `);

  return {
    student,
    enrollment,
    academic_year: year,

    setup_required:
      !year ||
      !enrollment ||
      !enrollment.section_id,

    attendance: {
      ...attendance[0],

      minimum_required_percentage:
        settings[0]?.threshold ?? 75,

      recent_records: recentAttendance,
    },

    homework: {
      summary: homeworkSummary[0],
      recent_homework: recentHomework,
    },

    finance: {
      summary: finance[0],
      pending_fees: pendingFees,
    },

    today_timetable: timetable,
    upcoming_exams: upcomingExams,
    recent_results: recentResults,
    recent_awards: awards,
    recent_certificates: certificates,
    upcoming_holidays: holidays,
  };
}

// 5. Main student dashboard

export async function getStudentDashboard(
  actor: CommunicationActor,
  filters: StudentDashboardQuery
) {
  if (!actor.roles.includes("student")) {
    throw new StudentError(
      403,
      "Student access required"
    );
  }

  // Module access; disabled sections return empty data
  const features = await loadFeatureAccess(
    actor.schoolId,
    STUDENT_DASHBOARD_FEATURES
  );

  return prisma.$transaction(async tx => {
    const year = await resolveDashboardYear(
      tx,
      actor.schoolId,
      filters.academic_year_id
    );

    if (
      year &&
      (!year.is_current || year.status === "completed")
    ) {
      throw new StudentError(
        400,
        "Dashboard requires the current academic year"
      );
    }

    const schools = await tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      SELECT
        id,
        name,
        school_code,
        logo_url

      FROM school_erp.schools

      WHERE id = ${actor.schoolId}::uuid
    `);

    const data = await getStudentDashboardData(
      tx,
      actor,
      "student",
      year,
      filters.recent_limit,
      features
    );

    const communication =
      await getDashboardCommunication(
        tx,
        actor,
        "student",
        data.student,
        data.enrollment,
        year?.id ?? null,
        filters.recent_limit,
        features
      );

    return {
      school: schools[0] ?? null,

      ...data,

      communication,

      // Which modules are enabled; disabled sections above are empty
      feature_access: features,

      generated_at: new Date().toISOString(),
    };

  }, {
    isolationLevel: "RepeatableRead",
    timeout: 30000,
  });
}
