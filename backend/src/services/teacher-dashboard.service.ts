
import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import {
  loadFeatureAccess,
  whenEnabled,
} from "../utils/feature-access";

import {
  resolveDashboardYear,
} from "./admin-dashboard.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  TeacherDashboardQuery,
} from "../validations/teacher/teacher-dashboard.validation";

interface TeacherRecord {
  id: string;
  user_id: string;
  staff_code: string;
  full_name: string;
  designation: string | null;
  department: string | null;
  campus_id: string | null;
}

const today = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

export async function requireTeacher(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor
) {
  if (!actor.roles.includes("teacher")) {
    throw new StudentError(
      403,
      "Teacher access required"
    );
  }

  const rows = await tx.$queryRaw<TeacherRecord[]>(
    Prisma.sql`
      SELECT
        id,
        user_id,
        staff_code,
        designation,
        department,
        campus_id,

        CONCAT_WS(
          ' ',
          first_name,
          last_name
        ) AS full_name

      FROM school_erp.staff

      WHERE school_id = ${actor.schoolId}::uuid
        AND user_id = ${actor.userId}::uuid
        AND staff_type = 'teaching'
        AND status = 'active'
    `
  );

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Active teacher profile not found"
    );
  }

  return rows[0];
}

export async function getTeacherDashboard(
  actor: CommunicationActor,
  filters: TeacherDashboardQuery
) {
  return prisma.$transaction(async tx => {
    const schoolId = actor.schoolId;

    const teacher = await requireTeacher(
      tx,
      actor
    );

    const staffId = teacher.id;

    const year = await resolveDashboardYear(
      tx,
      schoolId,
      filters.academic_year_id
    );

    if (year && !year.is_current) {
      throw new StudentError(
        400,
        "Teacher dashboard requires the current academic year"
      );
    }

    const yearId = year?.id ?? null;

    // Module access for this school; disabled sections return empty data
    const features = await loadFeatureAccess(schoolId, [
      "ATTENDANCE",
      "TIMETABLE",
      "HOMEWORK",
      "EXAMINATION",
      "ANNOUNCEMENT",
      "NOTICE",
      "MESSAGING",
      "NOTIFICATION",
    ] as const);

    // School profile

    const schools = await tx.$queryRaw<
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

    // Assigned classes and sections

    const assignedSections = Prisma.sql`
      assigned_sections AS (
        SELECT DISTINCT
          sec.id AS section_id,
          sec.name AS section_name,
          c.id AS class_id,
          c.name AS class_name,

          COALESCE(
            sec.class_teacher_staff_id =
              ${staffId}::uuid,
            false
          ) AS is_class_teacher

        FROM school_erp.sections sec

        JOIN school_erp.classes c
          ON c.school_id = sec.school_id
          AND c.id = sec.class_id

        WHERE sec.school_id = ${schoolId}::uuid
          AND ${yearId}::uuid IS NOT NULL
          AND sec.status = 'active'
          AND c.status = 'active'

          AND (
            c.campus_id IS NULL
            OR c.campus_id = ${teacher.campus_id}::uuid
          )

          AND (
            sec.class_teacher_staff_id = ${staffId}::uuid

            -- Subject teacher of this section: same rule as My Classes
            -- (section-level assignment, else the class-level teacher)
            OR EXISTS (
              SELECT 1
              FROM school_erp.class_subjects cs
              LEFT JOIN school_erp.section_subject_teachers sst
                ON sst.school_id = cs.school_id
                AND sst.academic_year_id = cs.academic_year_id
                AND sst.section_id = sec.id
                AND sst.subject_id = cs.subject_id
              WHERE cs.school_id = sec.school_id
                AND cs.class_id = c.id
                AND cs.academic_year_id = ${yearId}::uuid
                AND COALESCE(sst.teacher_staff_id, cs.teacher_staff_id)
                  = ${staffId}::uuid
            )
          )
      )
    `;

    const assignedClasses = await tx.$queryRaw(
      Prisma.sql`
        WITH ${assignedSections}

        SELECT
          a.*,

          COUNT(DISTINCT st.id)::integer
            AS total_students

        FROM assigned_sections a

        LEFT JOIN school_erp.student_enrollments e
          ON e.school_id = ${schoolId}::uuid
          AND e.section_id = a.section_id
          AND e.academic_year_id = ${yearId}::uuid
          AND e.status = 'active'

        LEFT JOIN school_erp.students st
          ON st.school_id = e.school_id
          AND st.id = e.student_id
          AND st.status = 'active'

        GROUP BY
          a.section_id,
          a.section_name,
          a.class_id,
          a.class_name,
          a.is_class_teacher

        ORDER BY a.class_name, a.section_name
      `
    );

    // Section + subject pairs this teacher teaches (same rule as My Classes)
    const subjectAssignmentsFrom = Prisma.sql`
      FROM assigned_sections a
      JOIN school_erp.class_subjects cs
        ON cs.school_id = ${schoolId}::uuid
        AND cs.class_id = a.class_id
        AND cs.academic_year_id = ${yearId}::uuid
      JOIN school_erp.subjects sub
        ON sub.school_id = cs.school_id
        AND sub.id = cs.subject_id
      LEFT JOIN school_erp.section_subject_teachers sst
        ON sst.school_id = cs.school_id
        AND sst.academic_year_id = cs.academic_year_id
        AND sst.section_id = a.section_id
        AND sst.subject_id = cs.subject_id
      WHERE COALESCE(sst.teacher_staff_id, cs.teacher_staff_id)
          = ${staffId}::uuid
        AND sub.status = 'active'
    `;

    // Main dashboard statistics

    const summaries = await tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      WITH ${assignedSections}

      SELECT
        (
          SELECT COUNT(DISTINCT class_id)::integer
          FROM assigned_sections
        ) AS assigned_classes,

        (
          SELECT COUNT(*)::integer
          FROM assigned_sections
        ) AS assigned_sections,

        (
          SELECT COUNT(DISTINCT st.id)::integer

          FROM school_erp.student_enrollments e

          JOIN assigned_sections a
            ON a.section_id = e.section_id

          JOIN school_erp.students st
            ON st.school_id = e.school_id
            AND st.id = e.student_id

          WHERE e.school_id = ${schoolId}::uuid
            AND e.academic_year_id = ${yearId}::uuid
            AND e.status = 'active'
            AND st.status = 'active'
        ) AS assigned_students,

        (
          SELECT COUNT(DISTINCT cs.subject_id)::integer
          ${subjectAssignmentsFrom}
        ) AS assigned_subjects,

        -- One per section + subject taught (Maths and GK in 2-A = 2)
        (
          SELECT COUNT(DISTINCT (a.section_id, cs.subject_id))::integer
          ${subjectAssignmentsFrom}
        ) AS subject_assignments,

        ${features.TIMETABLE ? Prisma.sql`(
          SELECT COUNT(*)::integer
          FROM school_erp.timetable_entries t
          JOIN assigned_sections a
            ON a.section_id = t.section_id
          WHERE t.school_id = ${schoolId}::uuid
            AND t.academic_year_id = ${yearId}::uuid
            AND t.teacher_staff_id = ${staffId}::uuid
            AND t.day_of_week =
              EXTRACT(ISODOW FROM ${today})::integer
        )` : Prisma.sql`0`} AS today_periods,

        ${features.HOMEWORK ? Prisma.sql`(
          SELECT COUNT(*)::integer
          FROM school_erp.homework h
          WHERE h.school_id = ${schoolId}::uuid
            AND h.academic_year_id = ${yearId}::uuid
            AND h.teacher_staff_id = ${staffId}::uuid
            AND h.status = 'published'
        )` : Prisma.sql`0`} AS published_homework,

        ${features.HOMEWORK ? Prisma.sql`(
          SELECT COUNT(*)::integer

          FROM school_erp.homework_submissions hs

          JOIN school_erp.homework h
            ON h.school_id = hs.school_id
            AND h.id = hs.homework_id

          WHERE h.school_id = ${schoolId}::uuid
            AND h.academic_year_id = ${yearId}::uuid
            AND h.teacher_staff_id = ${staffId}::uuid
            AND h.status IN ('published', 'closed')
            AND hs.status = 'submitted'
        )` : Prisma.sql`0`} AS pending_homework_evaluation,

        ${features.EXAMINATION ? Prisma.sql`(
          SELECT COUNT(*)::integer

          FROM school_erp.exam_results r

          JOIN school_erp.exam_subjects es
            ON es.school_id = r.school_id
            AND es.id = r.exam_subject_id

          JOIN school_erp.exams ex
            ON ex.school_id = es.school_id
            AND ex.id = es.exam_id

          JOIN school_erp.sections sec
            ON sec.school_id = es.school_id
            AND sec.id = es.section_id

          JOIN school_erp.classes c
            ON c.school_id = sec.school_id
            AND c.id = sec.class_id

          WHERE r.school_id = ${schoolId}::uuid
            AND ex.academic_year_id = ${yearId}::uuid
            AND ex.status = 'ongoing'
            AND r.attendance_status = 'pending'
            AND sec.status = 'active'
            AND c.status = 'active'

            AND (
              c.campus_id IS NULL
              OR c.campus_id = ${teacher.campus_id}::uuid
            )

            AND EXISTS (
              SELECT 1

              FROM school_erp.class_subjects cs

              WHERE cs.school_id = es.school_id
                AND cs.class_id = sec.class_id
                AND cs.subject_id = es.subject_id
                AND cs.academic_year_id =
                  ex.academic_year_id
                AND cs.teacher_staff_id =
                  ${staffId}::uuid
            )
        )` : Prisma.sql`0`} AS pending_marks,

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

    // Today's timetable

    const timetable = await whenEnabled(features.TIMETABLE, () => tx.$queryRaw(
      Prisma.sql`
        WITH ${assignedSections}

        SELECT
          t.id,
          t.period_no,
          t.period_type,
          t.title,
          t.start_time::text,
          t.end_time::text,
          t.room_no,

          a.class_name,
          a.section_name,

          sub.name AS subject_name

        FROM school_erp.timetable_entries t

        JOIN assigned_sections a
          ON a.section_id = t.section_id

        LEFT JOIN school_erp.subjects sub
          ON sub.school_id = t.school_id
          AND sub.id = t.subject_id

        WHERE t.school_id = ${schoolId}::uuid
          AND t.academic_year_id = ${yearId}::uuid
          AND t.teacher_staff_id = ${staffId}::uuid
          AND t.day_of_week =
            EXTRACT(ISODOW FROM ${today})::integer

        ORDER BY
          t.start_time NULLS LAST,
          t.period_no
      `
    ), []);

    // Class-teacher attendance responsibilities

    const classAttendance = await whenEnabled(features.ATTENDANCE, () => tx.$queryRaw(
      Prisma.sql`
        WITH ${assignedSections},

        roster AS (
          SELECT
            e.student_id,
            e.section_id

          FROM school_erp.student_enrollments e

          JOIN school_erp.students st
            ON st.school_id = e.school_id
            AND st.id = e.student_id

          WHERE e.school_id = ${schoolId}::uuid
            AND e.academic_year_id = ${yearId}::uuid
            AND e.status = 'active'
            AND st.status = 'active'
        )

        SELECT
          a.class_id,
          a.class_name,
          a.section_id,
          a.section_name,

          COUNT(r.student_id)::integer
            AS total_students,

          COUNT(sa.id)::integer
            AS recorded_students,

          COUNT(sa.id) FILTER (
            WHERE sa.status = 'present'
          )::integer AS present,

          COUNT(sa.id) FILTER (
            WHERE sa.status = 'absent'
          )::integer AS absent,

          COUNT(sa.id) FILTER (
            WHERE sa.status = 'late'
          )::integer AS late,

          COUNT(sa.id) FILTER (
            WHERE sa.status = 'leave'
          )::integer AS leave,

          (
            COUNT(r.student_id) - COUNT(sa.id)
          )::integer AS unrecorded_students

        FROM assigned_sections a

        LEFT JOIN roster r
          ON r.section_id = a.section_id

        LEFT JOIN school_erp.student_attendance sa
          ON sa.school_id = ${schoolId}::uuid
          AND sa.student_id = r.student_id
          AND sa.section_id = r.section_id
          AND sa.academic_year_id = ${yearId}::uuid
          AND sa.attendance_date = ${today}

        WHERE a.is_class_teacher = true

        GROUP BY
          a.class_id,
          a.class_name,
          a.section_id,
          a.section_name

        ORDER BY a.class_name, a.section_name
      `
    ), []);

    // Recent homework

    const homework = await whenEnabled(features.HOMEWORK, () => tx.$queryRaw(
      Prisma.sql`
        SELECT
          h.id,
          h.title,
          h.assigned_date,
          h.due_date,
          h.status,

          sub.name AS subject_name,

          c.name AS class_name,
          sec.name AS section_name,

          (
            SELECT COUNT(*)::integer
            FROM school_erp.homework_submissions hs
            WHERE hs.school_id = h.school_id
              AND hs.homework_id = h.id
              AND hs.status = 'submitted'
          ) AS pending_evaluation

        FROM school_erp.homework h

        JOIN school_erp.subjects sub
          ON sub.school_id = h.school_id
          AND sub.id = h.subject_id

        JOIN school_erp.sections sec
          ON sec.school_id = h.school_id
          AND sec.id = h.section_id

        JOIN school_erp.classes c
          ON c.school_id = sec.school_id
          AND c.id = sec.class_id

        WHERE h.school_id = ${schoolId}::uuid
          AND h.academic_year_id = ${yearId}::uuid
          AND h.teacher_staff_id = ${staffId}::uuid

        ORDER BY h.assigned_date DESC, h.id

        LIMIT ${filters.recent_limit}
      `
    ), []);

    // Upcoming exam responsibilities

    const upcomingExams = await whenEnabled(features.EXAMINATION, () => tx.$queryRaw(
      Prisma.sql`
        SELECT
          es.id AS exam_subject_id,
          ex.id AS exam_id,
          ex.name AS exam_name,
          ex.status,

          sub.name AS subject_name,

          c.name AS class_name,
          sec.name AS section_name,

          es.exam_date,
          es.start_time::text,
          es.end_time::text

        FROM school_erp.exam_subjects es

        JOIN school_erp.exams ex
          ON ex.school_id = es.school_id
          AND ex.id = es.exam_id

        JOIN school_erp.subjects sub
          ON sub.school_id = es.school_id
          AND sub.id = es.subject_id

        JOIN school_erp.sections sec
          ON sec.school_id = es.school_id
          AND sec.id = es.section_id

        JOIN school_erp.classes c
          ON c.school_id = sec.school_id
          AND c.id = sec.class_id

        WHERE es.school_id = ${schoolId}::uuid
          AND ex.academic_year_id = ${yearId}::uuid
          AND ex.status IN ('scheduled', 'ongoing')
          AND es.exam_date >= ${today}
          AND sec.status = 'active'
          AND c.status = 'active'

          AND (
            c.campus_id IS NULL
            OR c.campus_id = ${teacher.campus_id}::uuid
          )

          AND EXISTS (
            SELECT 1

            FROM school_erp.class_subjects cs

            WHERE cs.school_id = es.school_id
              AND cs.class_id = sec.class_id
              AND cs.subject_id = es.subject_id
              AND cs.academic_year_id =
                ex.academic_year_id
              AND cs.teacher_staff_id = ${staffId}::uuid
          )

        ORDER BY es.exam_date, es.start_time, es.id

        LIMIT ${filters.recent_limit}
      `
    ), []);

    // Teacher announcements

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
          AND target_audience IN ('all', 'teacher')
          AND class_id IS NULL
          AND published_at <= CURRENT_TIMESTAMP

          AND (
            academic_year_id IS NULL
            OR academic_year_id = ${yearId}::uuid
          )

          AND (
            expires_at IS NULL
            OR expires_at > CURRENT_TIMESTAMP
          )

        ORDER BY published_at DESC, id

        LIMIT ${filters.recent_limit}
      `
    ), []);

    // Teacher notices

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
            'teacher',
            'staff'
          )

          AND published_at <= CURRENT_TIMESTAMP

          AND (
            expires_at IS NULL
            OR expires_at > CURRENT_TIMESTAMP
          )

        ORDER BY published_at DESC, id

        LIMIT ${filters.recent_limit}
      `
    ), []);

    // Personal notifications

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

        LIMIT ${filters.recent_limit}
      `
    ), []);

    return {
      school: schools[0] ?? null,
      teacher,
      academic_year: year,

      setup_required: year === null,

      summary: summaries[0],

      assigned_classes: assignedClasses,

      today_timetable: timetable,

      class_attendance: classAttendance,

      recent_homework: homework,

      upcoming_exams: upcomingExams,

      recent_announcements: announcements,

      recent_notices: notices,

      recent_notifications: notifications,

      // Which modules are enabled; disabled sections above are empty
      feature_access: features,

      generated_at: new Date().toISOString(),
    };

  }, {
    isolationLevel: "RepeatableRead",
    timeout: 30000,
    // The shared database is remote: Prisma's 2s default to start often times out
    maxWait: 10000,
  });
}
