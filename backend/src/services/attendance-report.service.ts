
import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import {
  requireReportAdmin,
  requireReportYear,
} from "./academic-report.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  AttendanceReportQuery,
  StudentAttendanceReportQuery,
  MonthlyAttendanceReportQuery,
  LowAttendanceReportQuery,
  StaffAttendanceReportQuery,
} from "../validations/admin/attendance-report.validation";
import {
  getMinimumAttendancePercentage,
} from "./system-setting.service";


const today = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

interface ReportDateRange {
  academic_year_id: string;
  from_date: string;
  to_date: string;
}

async function validateReportPeriod(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor,
  filters: ReportDateRange
) {
  const year = await requireReportYear(
    tx,
    actor.schoolId,
    filters.academic_year_id
  );

  if (
    filters.from_date < year.start_date ||
    filters.to_date > year.end_date
  ) {
    throw new StudentError(
      400,
      "Date range must be within the academic year"
    );
  }

  const rows = await tx.$queryRaw<
    { today: string }[]
  >(Prisma.sql`
    SELECT ${today}::text AS today
  `);

  if (filters.to_date > rows[0]!.today) {
    throw new StudentError(
      400,
      "Attendance report cannot include future dates"
    );
  }

  return year;
}

// Common attendance calculations

const attendanceSummary = Prisma.sql`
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

  COUNT(*) FILTER (
    WHERE status IN ('present', 'absent', 'late')
  )::integer AS eligible_days,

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
  ) AS attendance_percentage
`;

function studentAttendanceDataset(
  actor: CommunicationActor,
  filters: AttendanceReportQuery & {
    student_id?: string;
  }
) {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`a.school_id = ${actor.schoolId}::uuid`,

    Prisma.sql`
      a.academic_year_id =
        ${filters.academic_year_id}::uuid
    `,

    Prisma.sql`
      a.attendance_date BETWEEN
        ${filters.from_date}::date
        AND ${filters.to_date}::date
    `,
  ];

  if (filters.class_id) {
    conditions.push(
      Prisma.sql`sec.class_id = ${filters.class_id}::uuid`
    );
  }

  if (filters.section_id) {
    conditions.push(
      Prisma.sql`a.section_id = ${filters.section_id}::uuid`
    );
  }

  if (filters.student_id) {
    conditions.push(
      Prisma.sql`a.student_id = ${filters.student_id}::uuid`
    );
  }

  return Prisma.sql`
    WITH attendance_data AS (
      SELECT
        a.id,
        a.student_id,
        a.academic_year_id,
        a.attendance_date,
        a.status,
        a.remarks,

        st.admission_no,

        CONCAT_WS(
          ' ',
          st.first_name,
          st.last_name
        ) AS student_name,

        sec.id AS section_id,
        sec.name AS section_name,

        cls.id AS class_id,
        cls.name AS class_name

      FROM school_erp.student_attendance a

      JOIN school_erp.students st
        ON st.school_id = a.school_id
        AND st.id = a.student_id

      JOIN school_erp.sections sec
        ON sec.school_id = a.school_id
        AND sec.id = a.section_id

      JOIN school_erp.classes cls
        ON cls.school_id = sec.school_id
        AND cls.id = sec.class_id

      WHERE ${Prisma.join(conditions, " AND ")}
    )
  `;
}

// 1. Attendance Overview

export async function getAttendanceOverview(
  actor: CommunicationActor,
  filters: AttendanceReportQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const year = await validateReportPeriod(
      tx,
      actor,
      filters
    );

    const rows = await tx.$queryRaw<unknown[]>(Prisma.sql`
      ${studentAttendanceDataset(actor, filters)}

      SELECT
        ${attendanceSummary},

        COUNT(DISTINCT student_id)::integer
          AS students_with_attendance,

        COUNT(DISTINCT attendance_date)::integer
          AS dates_with_attendance,

        COUNT(DISTINCT class_id)::integer
          AS classes_with_attendance

      FROM attendance_data
    `);

    return {
      academic_year: year,
      period: {
        from_date: filters.from_date,
        to_date: filters.to_date,
      },
      summary: rows[0],
      count_unit: "student_day_records",
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 2. Class-wise Attendance

export async function getClassAttendanceReport(
  actor: CommunicationActor,
  filters: AttendanceReportQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    await validateReportPeriod(
      tx,
      actor,
      filters
    );

    const records = await tx.$queryRaw(Prisma.sql`
      ${studentAttendanceDataset(actor, filters)}

      SELECT
        class_id,
        class_name,

        COUNT(DISTINCT student_id)::integer
          AS students_with_attendance,

        ${attendanceSummary}

      FROM attendance_data

      GROUP BY class_id, class_name

      ORDER BY class_name
    `);

    const sections = await tx.$queryRaw(Prisma.sql`
      ${studentAttendanceDataset(actor, filters)}

      SELECT
        class_id,
        class_name,
        section_id,
        section_name,

        COUNT(DISTINCT student_id)::integer
          AS students_with_attendance,

        ${attendanceSummary}

      FROM attendance_data

      GROUP BY
        class_id,
        class_name,
        section_id,
        section_name

      ORDER BY class_name, section_name
    `);

    return {
      class_wise: records,
      section_wise: sections,
      count_unit: "student_day_records",
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 3. Individual Student Attendance

export async function getStudentAttendanceReport(
  actor: CommunicationActor,
  filters: StudentAttendanceReportQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const year = await validateReportPeriod(
      tx,
      actor,
      filters
    );

    const students = await tx.$queryRaw<unknown[]>(Prisma.sql`
      SELECT
        id,
        admission_no,

        CONCAT_WS(
          ' ',
          first_name,
          last_name
        ) AS student_name,

        status

      FROM school_erp.students

      WHERE school_id = ${actor.schoolId}::uuid
        AND id = ${filters.student_id}::uuid
    `);

    if (!students[0]) {
      throw new StudentError(404, "Student not found");
    }

    const enrollments = await tx.$queryRaw<unknown[]>(Prisma.sql`
      SELECT id
      FROM school_erp.student_enrollments
      WHERE school_id = ${actor.schoolId}::uuid
        AND student_id = ${filters.student_id}::uuid
        AND academic_year_id =
          ${filters.academic_year_id}::uuid
    `);

    if (!enrollments[0]) {
      throw new StudentError(
        404,
        "Student enrollment not found for this academic year"
      );
    }

    const summaries = await tx.$queryRaw<unknown[]>(Prisma.sql`
      ${studentAttendanceDataset(actor, filters)}

      SELECT ${attendanceSummary}

      FROM attendance_data
    `);

    const records = await tx.$queryRaw(Prisma.sql`
      ${studentAttendanceDataset(actor, filters)}

      SELECT
        attendance_date,
        class_name,
        section_name,
        status,
        remarks

      FROM attendance_data

      ORDER BY attendance_date DESC
    `);

    return {
      student: students[0],
      academic_year: year,

      period: {
        from_date: filters.from_date,
        to_date: filters.to_date,
      },

      summary: summaries[0],
      records,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 4. Monthly Attendance Report

export async function getMonthlyAttendanceReport(
  actor: CommunicationActor,
  filters: MonthlyAttendanceReportQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const year = await requireReportYear(
      tx,
      actor.schoolId,
      filters.academic_year_id
    );

    const dates = await tx.$queryRaw<
      {
        month_end: string;
        today: string;
      }[]
    >(Prisma.sql`
      SELECT
        (
          ${filters.month}::date
          + INTERVAL '1 month'
          - INTERVAL '1 day'
        )::date::text AS month_end,

        ${today}::text AS today
    `);

    const monthEnd = dates[0]!.month_end;
    const currentDate = dates[0]!.today;

    const fromDate =
      filters.month > year.start_date
        ? filters.month
        : year.start_date;

    const toDate = [
      monthEnd,
      currentDate,
      year.end_date,
    ].sort()[0]!;

    if (fromDate > toDate) {
      throw new StudentError(
        400,
        "Selected month is outside the available academic period"
      );
    }

    const period = {
      academic_year_id: filters.academic_year_id,
      class_id: filters.class_id,
      section_id: filters.section_id,
      from_date: fromDate,
      to_date: toDate,
    };

    const summaries = await tx.$queryRaw<unknown[]>(Prisma.sql`
      ${studentAttendanceDataset(actor, period)}

      SELECT ${attendanceSummary}

      FROM attendance_data
    `);

    const dailyRecords = await tx.$queryRaw(Prisma.sql`
      ${studentAttendanceDataset(actor, period)},

      daily AS (
        SELECT
          attendance_date,
          ${attendanceSummary}

        FROM attendance_data

        GROUP BY attendance_date
      ),

      calendar_days AS (
        SELECT GENERATE_SERIES(
          ${fromDate}::date,
          ${toDate}::date,
          INTERVAL '1 day'
        )::date AS attendance_date
      )

      SELECT
        cd.attendance_date,

        COALESCE(d.recorded_days, 0)
          AS recorded_count,

        COALESCE(d.present_days, 0)
          AS present_count,

        COALESCE(d.absent_days, 0)
          AS absent_count,

        COALESCE(d.late_days, 0)
          AS late_count,

        COALESCE(d.leave_days, 0)
          AS leave_count,

        d.attendance_percentage,

        CASE
          WHEN d.attendance_date IS NULL
          THEN 'not_recorded'
          ELSE 'recorded'
        END AS recording_status

      FROM calendar_days cd

      LEFT JOIN daily d
        ON d.attendance_date = cd.attendance_date

      ORDER BY cd.attendance_date
    `);

    return {
      academic_year: year,
      month: filters.month,
      from_date: fromDate,
      to_date: toDate,
      summary: summaries[0],
      daily_records: dailyRecords,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 5. Low Attendance Report

export async function getLowAttendanceReport(
  actor: CommunicationActor,
  filters: LowAttendanceReportQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    await validateReportPeriod(
      tx,
      actor,
      filters
    );

    const threshold =
      filters.threshold ??
      await getMinimumAttendancePercentage(
        actor.schoolId,
        tx
      );

    const base = Prisma.sql`
      ${studentAttendanceDataset(actor, filters)},

      student_summary AS (
        SELECT
          student_id,
          student_name,
          admission_no,
          ${attendanceSummary}

        FROM attendance_data

        GROUP BY
          student_id,
          student_name,
          admission_no
      ),

      low_attendance AS (
        SELECT *

        FROM student_summary

        WHERE eligible_days > 0

          AND
            100.0 * (present_days + late_days)
              / NULLIF(eligible_days, 0)
            < ${threshold}::numeric
      )
    `;

    const records = await tx.$queryRaw(Prisma.sql`
      ${base}

      SELECT *

      FROM low_attendance

      ORDER BY attendance_percentage, student_id

      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      ${base}

      SELECT COUNT(*)::integer AS total

      FROM low_attendance
    `);

    const total = counts[0]?.total ?? 0;

    return {
      threshold,

      threshold_source:
        filters.threshold !== undefined
          ? "request"
          : "school_settings",

      records,

      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };

  }, {
    isolationLevel: "RepeatableRead",
  });
}


 

// 6. Staff Attendance Report

export async function getStaffAttendanceReport(
  actor: CommunicationActor,
  filters: StaffAttendanceReportQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const year = await validateReportPeriod(
      tx,
      actor,
      filters
    );

    const conditions: Prisma.Sql[] = [
      Prisma.sql`a.school_id = ${actor.schoolId}::uuid`,

      Prisma.sql`
        a.attendance_date BETWEEN
          ${filters.from_date}::date
          AND ${filters.to_date}::date
      `,
    ];

    if (filters.staff_id) {
      conditions.push(
        Prisma.sql`a.staff_id = ${filters.staff_id}::uuid`
      );
    }

    if (filters.staff_type) {
      conditions.push(
        Prisma.sql`st.staff_type = ${filters.staff_type}`
      );
    }

    if (filters.campus_id) {
      conditions.push(
        Prisma.sql`st.campus_id = ${filters.campus_id}::uuid`
      );
    }

    const base = Prisma.sql`
      WITH attendance_data AS (
        SELECT
          a.staff_id,
          a.attendance_date,
          a.status,

          st.staff_code,
          st.staff_type,
          st.designation,
          st.department,

          CONCAT_WS(
            ' ',
            st.first_name,
            st.last_name
          ) AS staff_name

        FROM school_erp.staff_attendance a

        JOIN school_erp.staff st
          ON st.school_id = a.school_id
          AND st.id = a.staff_id

        WHERE ${Prisma.join(conditions, " AND ")}
      ),

      staff_summary AS (
        SELECT
          staff_id,
          staff_code,
          staff_name,
          staff_type,
          designation,
          department,

          ${attendanceSummary}

        FROM attendance_data

        GROUP BY
          staff_id,
          staff_code,
          staff_name,
          staff_type,
          designation,
          department
      )
    `;

    const records = await tx.$queryRaw(Prisma.sql`
      ${base}

      SELECT *

      FROM staff_summary

      ORDER BY staff_name, staff_id

      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const summaries = await tx.$queryRaw<unknown[]>(Prisma.sql`
      ${base}

      SELECT
        COUNT(DISTINCT staff_id)::integer
          AS total_staff,

        ${attendanceSummary}

      FROM attendance_data
    `);

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      ${base}

      SELECT COUNT(*)::integer AS total

      FROM staff_summary
    `);

    const total = counts[0]?.total ?? 0;

    return {
      academic_year: year,

      period: {
        from_date: filters.from_date,
        to_date: filters.to_date,
      },

      summary: summaries[0],
      records,

      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}
