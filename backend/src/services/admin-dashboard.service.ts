
import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import {
  loadAllFeatureAccess,
  disabledAuditModules,
  whenEnabled,
} from "../utils/feature-access";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  AdminDashboardQuery,
} from "../validations/admin/admin-dashboard.validation";

export interface DashboardYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  status: string;
}

const today = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

export async function resolveDashboardYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId?: string
): Promise<DashboardYear | null> {

    
  const rows = await tx.$queryRaw<DashboardYear[]>(
    Prisma.sql`
      SELECT
        id,
        name,
        start_date::text,
        end_date::text,
        is_current,
        status

      FROM school_erp.academic_years

      WHERE school_id = ${schoolId}::uuid

      ${
        yearId
          ? Prisma.sql`AND id = ${yearId}::uuid`
          : Prisma.sql`AND is_current = true`
      }

      LIMIT 1
    `
  );

  if (yearId && !rows[0]) {
    throw new StudentError(
      404,
      "Academic year not found"
    );
  }

  return rows[0] ?? null;
}

export async function getAdminDashboard(
  actor: CommunicationActor,
  filters: AdminDashboardQuery
) {
  if (!actor.roles.includes("admin")) {
    throw new StudentError(403, "Admin access required");
  }

  // The queries are independent, so they run in parallel instead of one after
  // another in a transaction (much faster on the remote database).
  const tx = prisma;
  return (async () => {
    const schoolId = actor.schoolId;

    const year = await resolveDashboardYear(
      tx,
      schoolId,
      filters.academic_year_id
    );

    const yearId = year?.id ?? null;

    // Module access for this school; disabled sections return empty data
    const allFeatures = await loadAllFeatureAccess(schoolId);
    const dashboardCodes = [
      "ADMISSION",
      "ATTENDANCE",
      "STAFF_ATTENDANCE",
      "FEES",
      "EXAMINATION",
      "HOLIDAY",
      "ANNOUNCEMENT",
      "MESSAGING",
      "NOTIFICATION",
    ] as const;
    const features = Object.fromEntries(
      dashboardCodes.map(code => [code, allFeatures[code] === true])
    ) as Record<typeof dashboardCodes[number], boolean>;

    // Audit entries of disabled modules are hidden on the dashboard
    const hiddenAuditModules = disabledAuditModules(allFeatures);

    // School details

    const schoolsQuery = tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      SELECT
        id,
        name,
        school_code,
        logo_url

      FROM school_erp.schools

      WHERE id = ${schoolId}::uuid
    `);

    // Main dashboard cards

    const summariesQuery = tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      SELECT
        (
          SELECT COUNT(*)::integer
          FROM school_erp.students
          WHERE school_id = ${schoolId}::uuid
            AND status = 'active'
        ) AS total_students,

        (
          SELECT COUNT(DISTINCT e.student_id)::integer
          FROM school_erp.student_enrollments e
          JOIN school_erp.students st
            ON st.school_id = e.school_id
            AND st.id = e.student_id
          WHERE e.school_id = ${schoolId}::uuid
            AND e.academic_year_id = ${yearId}::uuid
            AND e.status = 'active'
            AND st.status = 'active'
        ) AS active_enrollments,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.staff
          WHERE school_id = ${schoolId}::uuid
            AND status = 'active'
            AND staff_type = 'teaching'
        ) AS total_teachers,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.staff
          WHERE school_id = ${schoolId}::uuid
            AND status = 'active'
        ) AS total_staff,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.staff
          WHERE school_id = ${schoolId}::uuid
            AND status = 'active'
            AND staff_type = 'non_teaching'
        ) AS non_teaching_staff,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.classes
          WHERE school_id = ${schoolId}::uuid
            AND status = 'active'
        ) AS total_classes,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.sections s
          JOIN school_erp.classes c
            ON c.school_id = s.school_id
            AND c.id = s.class_id
          WHERE s.school_id = ${schoolId}::uuid
            AND s.status = 'active'
            AND c.status = 'active'
        ) AS total_sections,

        ${features.ADMISSION ? Prisma.sql`(
          SELECT COUNT(*)::integer
          FROM school_erp.admissions
          WHERE school_id = ${schoolId}::uuid
            AND academic_year_id = ${yearId}::uuid
            AND status IN ('submitted', 'under_review')
        )` : Prisma.sql`0`} AS pending_admissions,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.users
          WHERE school_id = ${schoolId}::uuid
            AND status = 'active'
        ) AS active_users,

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

    // Today's student attendance

    const attendanceQuery = whenEnabled(features.ATTENDANCE, () => tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      SELECT
        COUNT(*)::integer AS recorded_students,

        COUNT(*) FILTER (
          WHERE status = 'present'
        )::integer AS present,

        COUNT(*) FILTER (
          WHERE status = 'absent'
        )::integer AS absent,

        COUNT(*) FILTER (
          WHERE status = 'late'
        )::integer AS late,

        COUNT(*) FILTER (
          WHERE status = 'leave'
        )::integer AS leave,

        ROUND(
          100.0 * COUNT(*) FILTER (
            WHERE status IN ('present', 'late')
          )
          / NULLIF(
            COUNT(*) FILTER (
              WHERE status IN ('present', 'late', 'absent')
            ),
            0
          ),
          2
        )::float8 AS attendance_percentage

      FROM school_erp.student_attendance

      WHERE school_id = ${schoolId}::uuid
        AND academic_year_id = ${yearId}::uuid
        AND attendance_date = ${today}
    `), [{ recorded_students: 0, present: 0, absent: 0, late: 0, leave: 0, attendance_percentage: null }]);

    // Today's teacher attendance (active teaching staff only, from Staff Attendance)

    const staffAttendanceQuery = whenEnabled(features.STAFF_ATTENDANCE, () => tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      SELECT
        COUNT(*)::integer AS total_teachers,

        COUNT(a.id)::integer AS recorded_teachers,

        COUNT(*) FILTER (
          WHERE a.status = 'present'
        )::integer AS present,

        COUNT(*) FILTER (
          WHERE a.status = 'absent'
        )::integer AS absent,

        COUNT(*) FILTER (
          WHERE a.status = 'late'
        )::integer AS late,

        COUNT(*) FILTER (
          WHERE a.status = 'leave'
        )::integer AS leave,

        COUNT(*) FILTER (
          WHERE a.id IS NULL
        )::integer AS not_marked

      FROM school_erp.staff s

      LEFT JOIN school_erp.staff_attendance a
        ON a.school_id = s.school_id
        AND a.staff_id = s.id
        AND a.attendance_date = ${today}

      WHERE s.school_id = ${schoolId}::uuid
        AND s.status = 'active'
        AND s.staff_type = 'teaching'
    `), [{ total_teachers: 0, recorded_teachers: 0, present: 0, absent: 0, late: 0, leave: 0, not_marked: 0 }]);

    // Use the same successful payments for the daily totals and mode breakdown.

    const financeQuery = whenEnabled(features.FEES, () => tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      WITH month_payments AS (
        SELECT payment_date, student_id, payment_mode, amount
        FROM school_erp.fee_payments
        WHERE school_id = ${schoolId}::uuid
          AND status = 'success'
          AND payment_date BETWEEN DATE_TRUNC('month', ${today})::date AND ${today}
      ), today_payments AS (
        SELECT * FROM month_payments WHERE payment_date = ${today}
      ), by_mode AS (
        SELECT payment_mode, COUNT(*)::integer AS payments, SUM(amount) AS total
        FROM today_payments
        GROUP BY payment_mode
      )
      SELECT
        (SELECT COALESCE(SUM(amount), 0)::text FROM month_payments) AS month_collection,
        COALESCE(SUM(amount), 0)::text AS today_collection,
        COUNT(*)::integer AS today_payments,
        COUNT(DISTINCT student_id)::integer AS today_students,
        ROUND(AVG(amount), 2)::text AS today_average,
        MAX(amount)::text AS today_largest,
        (SELECT COALESCE(jsonb_agg(jsonb_build_object(
          'mode', payment_mode, 'payments', payments, 'amount', total::text
        ) ORDER BY total DESC, payment_mode), '[]'::jsonb) FROM by_mode) AS today_modes
      FROM today_payments
    `), [{
      today_collection: "0", month_collection: "0", today_payments: 0,
      today_students: 0, today_average: null, today_largest: null, today_modes: [],
    }]);

    // Student distribution by class

    const classDistributionQuery = tx.$queryRaw(
      Prisma.sql`
        SELECT
          c.id AS class_id,
          c.name AS class_name,
          COUNT(DISTINCT st.id)::integer AS total_students

        FROM school_erp.classes c

        LEFT JOIN school_erp.student_enrollments e
          ON e.school_id = c.school_id
          AND e.class_id = c.id
          AND e.academic_year_id = ${yearId}::uuid
          AND e.status = 'active'

        LEFT JOIN school_erp.students st
          ON st.school_id = e.school_id
          AND st.id = e.student_id
          AND st.status = 'active'

        WHERE c.school_id = ${schoolId}::uuid
          AND c.status = 'active'

        GROUP BY c.id, c.name, c.sort_order

        ORDER BY c.sort_order NULLS LAST, c.name
      `
    );

    // Last seven days attendance

    const attendanceTrendQuery = whenEnabled(features.ATTENDANCE, () => tx.$queryRaw(
      Prisma.sql`
        SELECT
          attendance_date::text AS date,

          COUNT(*) FILTER (
            WHERE status = 'present'
          )::integer AS present,

          COUNT(*) FILTER (
            WHERE status = 'absent'
          )::integer AS absent,

          COUNT(*) FILTER (
            WHERE status = 'late'
          )::integer AS late,

          ROUND(
            100.0 * COUNT(*) FILTER (
              WHERE status IN ('present', 'late')
            )
            / NULLIF(
              COUNT(*) FILTER (
                WHERE status IN ('present', 'late', 'absent')
              ),
              0
            ),
            2
          )::float8 AS percentage

        FROM school_erp.student_attendance

        WHERE school_id = ${schoolId}::uuid
          AND academic_year_id = ${yearId}::uuid
          AND attendance_date BETWEEN
            ${today} - 6 AND ${today}

        GROUP BY attendance_date

        ORDER BY attendance_date
      `
    ), []);

    // Last six calendar months fee collection

    const feeTrendQuery = whenEnabled(features.FEES, () => tx.$queryRaw(
      Prisma.sql`
        WITH months AS (
          SELECT GENERATE_SERIES(
            DATE_TRUNC('month', ${today})
              - INTERVAL '5 months',
            DATE_TRUNC('month', ${today}),
            INTERVAL '1 month'
          )::date AS month_start
        ),

        collections AS (
          SELECT
            DATE_TRUNC(
              'month',
              payment_date
            )::date AS month_start,

            SUM(amount) AS collected

          FROM school_erp.fee_payments

          WHERE school_id = ${schoolId}::uuid
            AND status = 'success'
            AND payment_date >=
              (
                DATE_TRUNC('month', ${today})
                - INTERVAL '5 months'
              )::date
            AND payment_date <= ${today}

          GROUP BY 1
        )

        SELECT
          TO_CHAR(m.month_start, 'YYYY-MM')
            AS month,

          COALESCE(c.collected, 0)::text
            AS collected

        FROM months m

        LEFT JOIN collections c
          ON c.month_start = m.month_start

        ORDER BY m.month_start
      `
    ), []);

    // Upcoming examinations

    const upcomingExamsQuery = whenEnabled(features.EXAMINATION, () => tx.$queryRaw(
      Prisma.sql`
        SELECT
          id,
          name,
          exam_type,
          start_date,
          end_date,
          status

        FROM school_erp.exams

        WHERE school_id = ${schoolId}::uuid
          AND academic_year_id = ${yearId}::uuid
          AND status = 'scheduled'
          AND start_date >= ${today}

        ORDER BY start_date, id

        LIMIT ${filters.recent_limit}
      `
    ), []);

    // Upcoming and ongoing holidays

    const upcomingHolidaysQuery = whenEnabled(features.HOLIDAY, () => tx.$queryRaw(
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

        LIMIT ${filters.recent_limit}
      `
    ), []);

    // Recent admissions

    const recentAdmissionsQuery = whenEnabled(features.ADMISSION, () => tx.$queryRaw(
      Prisma.sql`
        SELECT
          id,
          application_no,
          applicant_name,
          applying_for_class,
          application_date,
          status

        FROM school_erp.admissions

        WHERE school_id = ${schoolId}::uuid
          AND academic_year_id = ${yearId}::uuid

        ORDER BY created_at DESC, id

        LIMIT ${filters.recent_limit}
      `
    ), []);

    // Recent audit activity

    const recentActivityQuery = tx.$queryRaw(
      Prisma.sql`
        SELECT
          id,
          actor_name,
          action,
          module,
          description,
          status,
          created_at

        FROM school_erp.audit_logs

        WHERE school_id = ${schoolId}::uuid

          AND NOT (
            TRIM(BOTH '_' FROM REGEXP_REPLACE(
              LOWER(COALESCE(module, '')),
              '[^a-z0-9]+',
              '_',
              'g'
            )) = ANY(${hiddenAuditModules}::text[])
          )

        ORDER BY created_at DESC, id

        LIMIT ${filters.recent_limit}
      `
    );

    const announcementsQuery = whenEnabled(features.ANNOUNCEMENT, () => tx.$queryRaw(
      Prisma.sql`
        SELECT
          id,
          title,
          priority,
          target_audience,
          published_at

        FROM school_erp.announcements

        WHERE school_id = ${schoolId}::uuid
          AND status = 'published'
          AND published_at <= CURRENT_TIMESTAMP
          AND (
            expires_at IS NULL
            OR expires_at > CURRENT_TIMESTAMP
          )
          AND (
            academic_year_id IS NULL
            OR academic_year_id = ${yearId}::uuid
          )

        ORDER BY published_at DESC, id

        LIMIT ${filters.recent_limit}
      `
    ), []);

    // Fee collected in the selected academic year
    const yearCollectionQuery = whenEnabled(features.FEES, () => tx.$queryRaw<{ total: string }[]>(Prisma.sql`
      SELECT COALESCE(SUM(amount), 0)::text AS total
      FROM school_erp.fee_payments
      WHERE school_id = ${schoolId}::uuid
        AND status = 'success'
        AND payment_date BETWEEN ${year?.start_date ?? null}::date AND ${year?.end_date ?? null}::date
    `), [{ total: "0" }]);

    // Students added most recently (Admin > Students), with their class
    const recentStudentsQuery = tx.$queryRaw(
      Prisma.sql`
        SELECT
          st.id,
          st.admission_no,
          TRIM(st.first_name || ' ' || COALESCE(st.last_name, '')) AS name,
          COALESCE(st.admission_date, st.created_at::date)::text AS admission_date,
          c.name AS class_name,
          s.name AS section_name

        FROM school_erp.students st

        LEFT JOIN school_erp.student_enrollments e
          ON e.school_id = st.school_id
          AND e.student_id = st.id
          AND e.academic_year_id = ${yearId}::uuid

        LEFT JOIN school_erp.classes c
          ON c.school_id = e.school_id
          AND c.id = e.class_id

        LEFT JOIN school_erp.sections s
          ON s.school_id = e.school_id
          AND s.id = e.section_id

        WHERE st.school_id = ${schoolId}::uuid

        ORDER BY st.created_at DESC, st.id

        LIMIT ${filters.recent_limit}
      `
    );

    const [
      schools, summaries, attendance, staffAttendance, finance,
      classDistribution, attendanceTrend, feeTrend, upcomingExams,
      upcomingHolidays, recentAdmissions, recentActivity, announcements,
      yearCollection, recentStudents,
    ] = await Promise.all([
      schoolsQuery, summariesQuery, attendanceQuery, staffAttendanceQuery, financeQuery,
      classDistributionQuery, attendanceTrendQuery, feeTrendQuery, upcomingExamsQuery,
      upcomingHolidaysQuery, recentAdmissionsQuery, recentActivityQuery, announcementsQuery,
      yearCollectionQuery, recentStudentsQuery,
    ]);

    if (!schools[0]) {
      throw new StudentError(404, "School not found");
    }

    return {
      school: schools[0],
      academic_year: year,

      setup_required: year === null,

      summary: summaries[0],

      student_attendance: attendance[0],
      teacher_attendance: staffAttendance[0],

      finance: { ...finance[0], year_collection: yearCollection[0]?.total ?? "0" },

      charts: {
        class_distribution: classDistribution,
        attendance_trend: attendanceTrend,
        fee_collection_trend: feeTrend,
      },

      upcoming_exams: upcomingExams,
      upcoming_holidays: upcomingHolidays,
      recent_admissions: recentAdmissions,
      recent_students: recentStudents,
      recent_activity: recentActivity,
      recent_announcements: announcements,

      // Which modules are enabled; disabled sections above are empty
      feature_access: features,

      generated_at: new Date().toISOString(),
    };

  })();
}
