import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { loadFeatureAccess } from "../utils/feature-access";
import { resolveDashboardYear } from "./admin-dashboard.service";
import { requireTeacher } from "./teacher-dashboard.service";

import { StudentError } from "./student.service";
import {
  ATTENDANCE_HISTORY_MAX_DAYS,
  type AttendanceHistoryQuery,
} from "../validations/teacher/teacher-portal.validation";

import type { CommunicationActor } from "./notification.service";

// Read-only pages: plain queries, no transaction (nothing is written, and a
// transaction would hold one connection for the whole page load)
function readOnly<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return work(prisma);
}

// Attendance rate on My Classes covers this many recent days
const ATTENDANCE_WINDOW_DAYS = 30;

interface AssignmentRow {
  class_id: string;
  class_name: string;
  section_id: string;
  section_name: string;
  subject_id: string | null;
  subject_name: string | null;
  subject_code: string | null;
  is_class_teacher: boolean;
  total_students: number;
}

interface PeriodRow {
  section_id: string;
  subject_id: string | null;
  day_of_week: number;
  period_no: number;
  start_time: string | null;
  end_time: string | null;
  room_no: string | null;
}

interface AttendanceRow {
  section_id: string;
  total_records: number;
  attended_records: number;
  marked_days: number;
}

// The teacher's section + subject assignments for one academic year.
// A subject is theirs when section_subject_teachers names them for that
// section, or else class_subjects names them for the class. Sections where
// they are only class teacher come back with subject_id = null.
async function loadAssignments(
  tx: Prisma.TransactionClient,
  schoolId: string,
  staffId: string,
  campusId: string | null,
  yearId: string
) {
  return tx.$queryRaw<AssignmentRow[]>(Prisma.sql`
      WITH active_sections AS (
        SELECT
          sec.id AS section_id,
          sec.name AS section_name,
          sec.class_teacher_staff_id,
          c.id AS class_id,
          c.name AS class_name
        FROM school_erp.sections sec
        JOIN school_erp.classes c
          ON c.school_id = sec.school_id
          AND c.id = sec.class_id
        WHERE sec.school_id = ${schoolId}::uuid
          AND sec.status = 'active'
          AND c.status = 'active'
          AND (
            c.campus_id IS NULL
            OR c.campus_id = ${campusId}::uuid
          )
      ),

      subject_assignments AS (
        SELECT
          s.section_id,
          cs.subject_id
        FROM active_sections s
        JOIN school_erp.class_subjects cs
          ON cs.school_id = ${schoolId}::uuid
          AND cs.class_id = s.class_id
          AND cs.academic_year_id = ${yearId}::uuid
        LEFT JOIN school_erp.section_subject_teachers sst
          ON sst.school_id = cs.school_id
          AND sst.academic_year_id = cs.academic_year_id
          AND sst.section_id = s.section_id
          AND sst.subject_id = cs.subject_id
        WHERE COALESCE(sst.teacher_staff_id, cs.teacher_staff_id)
          = ${staffId}::uuid
      ),

      assignments AS (
        SELECT section_id, subject_id
        FROM subject_assignments

        UNION ALL

        -- Class-teacher sections where they teach no subject
        SELECT s.section_id, NULL::uuid
        FROM active_sections s
        WHERE s.class_teacher_staff_id = ${staffId}::uuid
          AND NOT EXISTS (
            SELECT 1 FROM subject_assignments sa
            WHERE sa.section_id = s.section_id
          )
      )

      SELECT
        s.class_id,
        s.class_name,
        s.section_id,
        s.section_name,
        sub.id AS subject_id,
        sub.name AS subject_name,
        sub.code AS subject_code,
        COALESCE(s.class_teacher_staff_id = ${staffId}::uuid, false)
          AS is_class_teacher,
        (
          SELECT COUNT(DISTINCT st.id)::integer
          FROM school_erp.student_enrollments e
          JOIN school_erp.students st
            ON st.school_id = e.school_id
            AND st.id = e.student_id
          WHERE e.school_id = ${schoolId}::uuid
            AND e.section_id = s.section_id
            AND e.academic_year_id = ${yearId}::uuid
            AND e.status = 'active'
            AND st.status = 'active'
        ) AS total_students
      FROM assignments a
      JOIN active_sections s
        ON s.section_id = a.section_id
      LEFT JOIN school_erp.subjects sub
        ON sub.school_id = ${schoolId}::uuid
        AND sub.id = a.subject_id
      WHERE a.subject_id IS NULL OR sub.status = 'active'
      ORDER BY s.class_name, s.section_name, sub.name NULLS FIRST
  `);
}

/**
 * Classes for the logged-in teacher, current academic year.
 * One row per section + subject they teach, plus one row for each
 * section where they are class teacher but teach no subject.
 * A subject is theirs when section_subject_teachers names them for
 * that section, or else class_subjects names them for the class.
 */
export async function getMyClasses(actor: CommunicationActor) {
  return readOnly(async tx => {
    const schoolId = actor.schoolId;
    const teacher = await requireTeacher(tx, actor);
    const staffId = teacher.id;

    const year = await resolveDashboardYear(tx, schoolId);

    if (!year) {
      return {
        academic_year: null,
        attendance_window_days: ATTENDANCE_WINDOW_DAYS,
        classes: [],
      };
    }

    const yearId = year.id;

    const features = await loadFeatureAccess(schoolId, [
      "ATTENDANCE",
      "TIMETABLE",
    ] as const);

    const assignments = await loadAssignments(
      tx,
      schoolId,
      staffId,
      teacher.campus_id,
      yearId
    );

    const sectionIds = [...new Set(assignments.map(a => a.section_id))];

    // This teacher's periods in those sections
    const periods =
      features.TIMETABLE && sectionIds.length > 0
        ? await tx.$queryRaw<PeriodRow[]>(Prisma.sql`
            SELECT
              t.section_id,
              t.subject_id,
              t.day_of_week::integer AS day_of_week,
              t.period_no::integer AS period_no,
              to_char(t.start_time, 'HH24:MI') AS start_time,
              to_char(t.end_time, 'HH24:MI') AS end_time,
              t.room_no
            FROM school_erp.timetable_entries t
            WHERE t.school_id = ${schoolId}::uuid
              AND t.academic_year_id = ${yearId}::uuid
              AND t.teacher_staff_id = ${staffId}::uuid
              AND t.section_id IN (${Prisma.join(
                sectionIds.map(id => Prisma.sql`${id}::uuid`)
              )})
            ORDER BY t.day_of_week, t.period_no
          `)
        : [];

    // Attendance is taken per section per day, so the rate is per section
    const attendance =
      features.ATTENDANCE && sectionIds.length > 0
        ? await tx.$queryRaw<AttendanceRow[]>(Prisma.sql`
            SELECT
              a.section_id,
              COUNT(*)::integer AS total_records,
              COUNT(*) FILTER (
                WHERE a.status IN ('present', 'late')
              )::integer AS attended_records,
              COUNT(DISTINCT a.attendance_date)::integer AS marked_days
            FROM school_erp.student_attendance a
            WHERE a.school_id = ${schoolId}::uuid
              AND a.academic_year_id = ${yearId}::uuid
              AND a.section_id IN (${Prisma.join(
                sectionIds.map(id => Prisma.sql`${id}::uuid`)
              )})
              AND a.attendance_date >=
                (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
                  - ${ATTENDANCE_WINDOW_DAYS}::integer
            GROUP BY a.section_id
          `)
        : [];

    const attendanceBySection = new Map(
      attendance.map(row => [row.section_id, row])
    );

    const classes = assignments.map(row => {
      const schedule = periods
        .filter(
          p =>
            p.section_id === row.section_id &&
            (row.subject_id === null || p.subject_id === row.subject_id)
        )
        .map(p => ({
          day_of_week: p.day_of_week,
          period_no: p.period_no,
          start_time: p.start_time,
          end_time: p.end_time,
          room_no: p.room_no,
        }));

      const att = attendanceBySection.get(row.section_id);

      return {
        key: `${row.section_id}:${row.subject_id ?? "class-teacher"}`,
        ...row,
        attendance_rate:
          att && att.total_records > 0
            ? Math.round((att.attended_records / att.total_records) * 1000) / 10
            : null,
        attendance_days: att?.marked_days ?? 0,
        rooms: [
          ...new Set(
            schedule
              .map(p => p.room_no)
              .filter((room): room is string => Boolean(room))
          ),
        ],
        schedule,
      };
    });

    return {
      academic_year: { id: year.id, name: year.name },
      attendance_window_days: ATTENDANCE_WINDOW_DAYS,
      features: {
        attendance: features.ATTENDANCE,
        timetable: features.TIMETABLE,
      },
      classes,
    };
  });
}

interface StudentRow {
  id: string;
  admission_no: string;
  first_name: string;
  last_name: string | null;
  gender: string | null;
  email: string | null;
  phone: string | null;
  admission_date: string | null;
  status: string;
  roll_no: string | null;
  class_id: string;
  class_name: string;
  section_id: string;
  section_name: string;
  attendance_total: number;
  attendance_attended: number;
  marks_obtained: string | null; // sum, Decimal as text
  marks_max: string | null;
  papers_marked: number;
}

/**
 * Students of every section on My Classes (current academic year), with
 * attendance for the year and average marks across all marked papers.
 * Average marks = total obtained / total max of papers where the student
 * was present and marks were entered.
 */
export async function getMyStudents(actor: CommunicationActor) {
  return readOnly(async tx => {
    const schoolId = actor.schoolId;
    const teacher = await requireTeacher(tx, actor);
    const year = await resolveDashboardYear(tx, schoolId);

    if (!year) {
      return { academic_year: null, students: [] };
    }

    const features = await loadFeatureAccess(schoolId, [
      "ATTENDANCE",
      "EXAMINATION",
    ] as const);

    const assignments = await loadAssignments(
      tx,
      schoolId,
      teacher.id,
      teacher.campus_id,
      year.id
    );

    // Per section: the subjects this teacher has there, and class teacher or not
    const sectionInfo = new Map<
      string,
      { subjects: string[]; is_class_teacher: boolean }
    >();

    for (const row of assignments) {
      const info = sectionInfo.get(row.section_id) ?? {
        subjects: [],
        is_class_teacher: row.is_class_teacher,
      };
      if (row.subject_name) info.subjects.push(row.subject_name);
      sectionInfo.set(row.section_id, info);
    }

    const sectionIds = [...sectionInfo.keys()];

    if (sectionIds.length === 0) {
      return {
        academic_year: { id: year.id, name: year.name },
        students: [],
      };
    }

    const sectionList = Prisma.join(
      sectionIds.map(id => Prisma.sql`${id}::uuid`)
    );

    const rows = await tx.$queryRaw<StudentRow[]>(Prisma.sql`
      SELECT
        st.id,
        st.admission_no,
        st.first_name,
        st.last_name,
        st.gender,
        st.email,
        st.phone,
        st.admission_date::text AS admission_date,
        st.status,
        e.roll_no,
        c.id AS class_id,
        c.name AS class_name,
        sec.id AS section_id,
        sec.name AS section_name,

        ${features.ATTENDANCE ? Prisma.sql`(
          SELECT COUNT(*)::integer
          FROM school_erp.student_attendance a
          WHERE a.school_id = st.school_id
            AND a.student_id = st.id
            AND a.academic_year_id = ${year.id}::uuid
        )` : Prisma.sql`0`} AS attendance_total,

        ${features.ATTENDANCE ? Prisma.sql`(
          SELECT COUNT(*)::integer
          FROM school_erp.student_attendance a
          WHERE a.school_id = st.school_id
            AND a.student_id = st.id
            AND a.academic_year_id = ${year.id}::uuid
            AND a.status IN ('present', 'late')
        )` : Prisma.sql`0`} AS attendance_attended,

        m.marks_obtained,
        m.marks_max,
        COALESCE(m.papers_marked, 0)::integer AS papers_marked

      FROM school_erp.student_enrollments e

      JOIN school_erp.students st
        ON st.school_id = e.school_id
        AND st.id = e.student_id

      JOIN school_erp.sections sec
        ON sec.school_id = e.school_id
        AND sec.id = e.section_id

      JOIN school_erp.classes c
        ON c.school_id = sec.school_id
        AND c.id = sec.class_id

      LEFT JOIN LATERAL (
        SELECT
          SUM(r.marks_obtained)::text AS marks_obtained,
          SUM(es.max_marks)::text AS marks_max,
          COUNT(*)::integer AS papers_marked
        FROM school_erp.exam_results r
        JOIN school_erp.exam_subjects es
          ON es.school_id = r.school_id
          AND es.id = r.exam_subject_id
        JOIN school_erp.exams ex
          ON ex.school_id = es.school_id
          AND ex.id = es.exam_id
        WHERE ${features.EXAMINATION}
          AND r.school_id = st.school_id
          AND r.student_id = st.id
          AND ex.academic_year_id = ${year.id}::uuid
          AND r.attendance_status = 'present'
          AND r.marks_obtained IS NOT NULL
      ) m ON true

      WHERE e.school_id = ${schoolId}::uuid
        AND e.academic_year_id = ${year.id}::uuid
        AND e.status = 'active'
        AND e.section_id IN (${sectionList})

      ORDER BY c.name, sec.name, e.roll_no NULLS LAST, st.first_name
    `);

    const students = rows.map(row => {
      const info = sectionInfo.get(row.section_id);
      const obtained = Number(row.marks_obtained ?? 0);
      const max = Number(row.marks_max ?? 0);

      return {
        id: row.id,
        admission_no: row.admission_no,
        roll_no: row.roll_no,
        first_name: row.first_name,
        last_name: row.last_name,
        gender: row.gender,
        email: row.email,
        phone: row.phone,
        admission_date: row.admission_date,
        status: row.status,
        class_id: row.class_id,
        class_name: row.class_name,
        section_id: row.section_id,
        section_name: row.section_name,
        my_subjects: info?.subjects ?? [],
        is_class_teacher: info?.is_class_teacher ?? false,
        attendance_rate:
          row.attendance_total > 0
            ? Math.round((row.attendance_attended / row.attendance_total) * 1000) / 10
            : null,
        attendance_days: row.attendance_total,
        average_marks:
          max > 0 ? Math.round((obtained / max) * 1000) / 10 : null,
        papers_marked: row.papers_marked,
      };
    });

    return {
      academic_year: { id: year.id, name: year.name },
      students,
    };
  });
}

interface HistoryRow {
  id: string;
  attendance_date: string;
  status: string;
  remarks: string | null;
  section_id: string;
  student_id: string;
  admission_no: string;
  first_name: string;
  last_name: string | null;
  roll_no: string | null;
}

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDay(date);
}

function daysBetween(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000
  );
}

/**
 * Attendance records of the teacher's sections (same sections as My Classes),
 * current academic year, for a date range of at most
 * ATTENDANCE_HISTORY_MAX_DAYS days (default: last 30 days).
 */
export async function getAttendanceHistory(
  actor: CommunicationActor,
  query: AttendanceHistoryQuery
) {
  return readOnly(async tx => {
    const schoolId = actor.schoolId;
    const teacher = await requireTeacher(tx, actor);
    const year = await resolveDashboardYear(tx, schoolId);

    // Today in India (school time), not the server's time zone
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
    }).format(new Date());

    const to = query.to ?? (query.from ? addDays(query.from, 29) : today);
    const from = query.from ?? addDays(to, -29);

    if (daysBetween(from, to) + 1 > ATTENDANCE_HISTORY_MAX_DAYS) {
      throw new StudentError(
        400,
        `Choose a range of ${ATTENDANCE_HISTORY_MAX_DAYS} days or less`
      );
    }

    const empty = {
      academic_year: year ? { id: year.id, name: year.name } : null,
      from,
      to,
      max_days: ATTENDANCE_HISTORY_MAX_DAYS,
      sections: [] as {
        section_id: string;
        class_name: string;
        section_name: string;
        is_class_teacher: boolean;
      }[],
      records: [] as unknown[],
    };

    if (!year) return empty;

    const assignments = await loadAssignments(
      tx,
      schoolId,
      teacher.id,
      teacher.campus_id,
      year.id
    );

    const sectionMap = new Map<string, (typeof empty.sections)[number]>();
    for (const row of assignments) {
      if (!sectionMap.has(row.section_id)) {
        sectionMap.set(row.section_id, {
          section_id: row.section_id,
          class_name: row.class_name,
          section_name: row.section_name,
          is_class_teacher: row.is_class_teacher,
        });
      }
    }

    const sections = [...sectionMap.values()];

    if (query.section_id && !sectionMap.has(query.section_id)) {
      throw new StudentError(403, "This section is not assigned to you");
    }

    const sectionIds = query.section_id ? [query.section_id] : [...sectionMap.keys()];

    if (sectionIds.length === 0) return { ...empty, sections };

    const rows = await tx.$queryRaw<HistoryRow[]>(Prisma.sql`
      SELECT
        a.id,
        a.attendance_date::text AS attendance_date,
        a.status,
        a.remarks,
        a.section_id,
        st.id AS student_id,
        st.admission_no,
        st.first_name,
        st.last_name,
        e.roll_no
      FROM school_erp.student_attendance a
      JOIN school_erp.students st
        ON st.school_id = a.school_id
        AND st.id = a.student_id
      LEFT JOIN school_erp.student_enrollments e
        ON e.school_id = a.school_id
        AND e.student_id = a.student_id
        AND e.academic_year_id = a.academic_year_id
        AND e.section_id = a.section_id
      WHERE a.school_id = ${schoolId}::uuid
        AND a.academic_year_id = ${year.id}::uuid
        AND a.section_id IN (${Prisma.join(
          sectionIds.map(id => Prisma.sql`${id}::uuid`)
        )})
        AND a.attendance_date BETWEEN ${from}::date AND ${to}::date
      ORDER BY a.attendance_date DESC, a.section_id,
        e.roll_no NULLS LAST, st.first_name
    `);

    const records = rows.map(row => {
      const section = sectionMap.get(row.section_id);
      return {
        id: row.id,
        date: row.attendance_date,
        status: row.status,
        remarks: row.remarks,
        section_id: row.section_id,
        class_name: section?.class_name ?? "",
        section_name: section?.section_name ?? "",
        student_id: row.student_id,
        admission_no: row.admission_no,
        student_name: [row.first_name, row.last_name].filter(Boolean).join(" "),
        roll_no: row.roll_no,
      };
    });

    return { ...empty, sections, records };
  });
}

interface ResultRow {
  id: string;
  exam_id: string;
  exam_name: string;
  exam_status: string;
  exam_date: string | null;
  exam_subject_id: string;
  section_id: string;
  class_name: string;
  section_name: string;
  subject_id: string;
  subject_name: string;
  student_id: string;
  admission_no: string;
  first_name: string;
  last_name: string | null;
  roll_no: string | null;
  attendance_status: string;
  marks_obtained: string | null;
  max_marks: string;
  pass_marks: string;
  grade: string | null;
  published_at: string | null;
}

/**
 * Exam marks already entered (present or absent) for the subjects this
 * teacher teaches, current academic year. Grade is the one the backend
 * worked out from the exam's grading scale when marks were saved.
 */
export async function getMyResults(actor: CommunicationActor) {
  return readOnly(async tx => {
    const schoolId = actor.schoolId;
    const teacher = await requireTeacher(tx, actor);
    const year = await resolveDashboardYear(tx, schoolId);

    if (!year) return { academic_year: null, results: [] };

    const assignments = (
      await loadAssignments(tx, schoolId, teacher.id, teacher.campus_id, year.id)
    ).filter(row => row.subject_id);

    if (assignments.length === 0) {
      return { academic_year: { id: year.id, name: year.name }, results: [] };
    }

    const pairs = Prisma.join(
      assignments.map(
        row => Prisma.sql`(${row.section_id}::uuid, ${row.subject_id}::uuid)`
      )
    );

    const rows = await tx.$queryRaw<ResultRow[]>(Prisma.sql`
      SELECT
        r.id,
        ex.id AS exam_id,
        ex.name AS exam_name,
        ex.status AS exam_status,
        es.exam_date::text AS exam_date,
        es.id AS exam_subject_id,
        sec.id AS section_id,
        c.name AS class_name,
        sec.name AS section_name,
        sub.id AS subject_id,
        sub.name AS subject_name,
        st.id AS student_id,
        st.admission_no,
        st.first_name,
        st.last_name,
        e.roll_no,
        r.attendance_status,
        r.marks_obtained::text AS marks_obtained,
        es.max_marks::text AS max_marks,
        es.pass_marks::text AS pass_marks,
        r.grade,
        r.published_at::text AS published_at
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
      JOIN school_erp.subjects sub
        ON sub.school_id = es.school_id
        AND sub.id = es.subject_id
      JOIN school_erp.students st
        ON st.school_id = r.school_id
        AND st.id = r.student_id
      LEFT JOIN school_erp.student_enrollments e
        ON e.school_id = r.school_id
        AND e.student_id = r.student_id
        AND e.academic_year_id = ex.academic_year_id
        AND e.section_id = es.section_id
      WHERE r.school_id = ${schoolId}::uuid
        AND ex.academic_year_id = ${year.id}::uuid
        AND (es.section_id, es.subject_id) IN (${pairs})
        AND r.attendance_status IN ('present', 'absent')
      ORDER BY es.exam_date DESC NULLS LAST, ex.name, c.name, sec.name,
        sub.name, e.roll_no NULLS LAST, st.first_name
    `);

    const results = rows.map(row => {
      const marks = row.marks_obtained === null ? null : Number(row.marks_obtained);
      const max = Number(row.max_marks);
      const pass = Number(row.pass_marks);
      const absent = row.attendance_status === "absent";

      return {
        id: row.id,
        exam_id: row.exam_id,
        exam_name: row.exam_name,
        exam_status: row.exam_status,
        exam_date: row.exam_date,
        exam_subject_id: row.exam_subject_id,
        section_id: row.section_id,
        class_name: row.class_name,
        section_name: row.section_name,
        subject_id: row.subject_id,
        subject_name: row.subject_name,
        student_id: row.student_id,
        admission_no: row.admission_no,
        student_name: [row.first_name, row.last_name].filter(Boolean).join(" "),
        roll_no: row.roll_no,
        attendance_status: row.attendance_status,
        marks_obtained: marks,
        max_marks: max,
        pass_marks: pass,
        percentage:
          !absent && marks !== null && max > 0
            ? Math.round((marks / max) * 1000) / 10
            : null,
        grade: row.grade,
        result: absent ? "absent" : marks !== null && marks >= pass ? "pass" : "fail",
        published: row.published_at !== null,
      };
    });

    return { academic_year: { id: year.id, name: year.name }, results };
  });
}

/**
 * The signed-in teacher's own profile (read only): staff record, campus,
 * and the classes / sections / subjects they teach in the current academic
 * year (same assignment rule as My Classes). Missing values come back as
 * null so the page can say so instead of guessing.
 */
export async function getMyProfile(actor: CommunicationActor) {
  return readOnly(async tx => {
    const schoolId = actor.schoolId;
    const teacher = await requireTeacher(tx, actor);

    const details = await tx.$queryRaw<
      {
        email: string | null;
        phone: string | null;
        campus_id: string | null;
        campus_name: string | null;
        campus_code: string | null;
      }[]
    >(Prisma.sql`
      SELECT
        COALESCE(NULLIF(sf.email, ''), NULLIF(u.email, '')) AS email,
        COALESCE(NULLIF(sf.phone, ''), NULLIF(u.phone, '')) AS phone,
        c.id AS campus_id,
        c.name AS campus_name,
        c.campus_code
      FROM school_erp.staff sf
      LEFT JOIN school_erp.users u
        ON u.school_id = sf.school_id
        AND u.id = sf.user_id
      LEFT JOIN school_erp.campuses c
        ON c.school_id = sf.school_id
        AND c.id = sf.campus_id
      WHERE sf.school_id = ${schoolId}::uuid
        AND sf.id = ${teacher.id}::uuid
    `);

    const detail = details[0];
    const year = await resolveDashboardYear(tx, schoolId);

    const rows = year
      ? await loadAssignments(tx, schoolId, teacher.id, teacher.campus_id, year.id)
      : [];

    // One entry per class-section, with the subjects taught there
    const sections = new Map<
      string,
      {
        class_id: string;
        class_name: string;
        section_id: string;
        section_name: string;
        is_class_teacher: boolean;
        subjects: string[];
      }
    >();
    const subjects = new Map<string, { id: string; name: string; code: string | null }>();
    let subjectAssignments = 0;

    for (const row of rows) {
      const entry = sections.get(row.section_id) ?? {
        class_id: row.class_id,
        class_name: row.class_name,
        section_id: row.section_id,
        section_name: row.section_name,
        is_class_teacher: row.is_class_teacher,
        subjects: [],
      };

      if (row.subject_id && row.subject_name) {
        entry.subjects.push(row.subject_name);
        subjects.set(row.subject_id, {
          id: row.subject_id,
          name: row.subject_name,
          code: row.subject_code,
        });
        subjectAssignments += 1;
      }

      sections.set(row.section_id, entry);
    }

    return {
      full_name: teacher.full_name,
      staff_code: teacher.staff_code,
      designation: teacher.designation,
      department: teacher.department,
      campus: detail?.campus_id
        ? {
            id: detail.campus_id,
            name: detail.campus_name,
            campus_code: detail.campus_code,
          }
        : null,
      email: detail?.email ?? null,
      phone: detail?.phone ?? null,
      academic_year: year ? { id: year.id, name: year.name } : null,
      classes: [...sections.values()],
      subjects: [...subjects.values()],
      counts: {
        classes: new Set(rows.map(row => row.class_id)).size,
        sections: sections.size,
        subjects: subjects.size,
        subject_assignments: subjectAssignments,
      },
    };
  });
}
