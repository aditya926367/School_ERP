
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  AcademicOverviewQuery,
  AcademicPerformanceQuery,
  StudentPerformanceQuery,
  RankReportQuery,
} from "../validations/admin/academic-report.validation";

export function requireReportAdmin(actor: CommunicationActor) {
  if (!actor.roles.includes("admin")) {
    throw new StudentError(403, "Report access denied");
  }
}

export async function requireReportYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string
) {
  const rows = await tx.$queryRaw<
    {
      id: string;
      name: string;
      start_date: string;
      end_date: string;
    }[]
  >(Prisma.sql`
    SELECT
      id,
      name,
      start_date::text,
      end_date::text
    FROM school_erp.academic_years
    WHERE school_id = ${schoolId}::uuid
      AND id = ${yearId}::uuid
  `);

  if (!rows[0]) {
    throw new StudentError(404, "Academic year not found");
  }

  return rows[0];
}

async function requirePublishedExam(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  examId: string
) {
  const rows = await tx.$queryRaw<unknown[]>(Prisma.sql`
    SELECT id, name, status, academic_year_id
    FROM school_erp.exams
    WHERE school_id = ${schoolId}::uuid
      AND academic_year_id = ${yearId}::uuid
      AND id = ${examId}::uuid
      AND status = 'published'
  `);

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Published examination not found"
    );
  }

  return rows[0];
}

function resultConditions(
  actor: CommunicationActor,
  filters: AcademicPerformanceQuery
) {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`ex.school_id = ${actor.schoolId}::uuid`,
    Prisma.sql`ex.academic_year_id = ${filters.academic_year_id}::uuid`,
    Prisma.sql`ex.id = ${filters.exam_id}::uuid`,
    Prisma.sql`ex.status = 'published'`,
    Prisma.sql`r.published_at IS NOT NULL`,
  ];

  if (filters.class_id) {
    conditions.push(
      Prisma.sql`sec.class_id = ${filters.class_id}::uuid`
    );
  }

  if (filters.section_id) {
    conditions.push(
      Prisma.sql`es.section_id = ${filters.section_id}::uuid`
    );
  }

  return Prisma.join(conditions, " AND ");
}

// Shared published marks dataset

function publishedMarks(
  actor: CommunicationActor,
  filters: AcademicPerformanceQuery
) {
  return Prisma.sql`
    marks AS (
      SELECT
        r.student_id,
        st.admission_no,
        CONCAT_WS(
          ' ',
          st.first_name,
          st.last_name
        ) AS student_name,

        es.id AS exam_subject_id,
        es.subject_id,
        sub.name AS subject_name,

        sec.class_id,
        cls.name AS class_name,
        sec.id AS section_id,
        sec.name AS section_name,

        es.max_marks,
        es.pass_marks,

        r.marks_obtained,
        r.attendance_status,
        r.grade,

        CASE
          WHEN r.attendance_status = 'absent'
          THEN 0
          ELSE r.marks_obtained
        END AS effective_marks,

        CASE
          WHEN r.attendance_status = 'absent'
          THEN true
          WHEN r.attendance_status = 'present'
            AND r.marks_obtained IS NOT NULL
          THEN true
          ELSE false
        END AS evaluated,

        CASE
          WHEN r.attendance_status = 'present'
            AND r.marks_obtained >= es.pass_marks
          THEN true
          ELSE false
        END AS passed

      FROM school_erp.exam_results r

      JOIN school_erp.exam_subjects es
        ON es.school_id = r.school_id
        AND es.id = r.exam_subject_id

      JOIN school_erp.exams ex
        ON ex.school_id = es.school_id
        AND ex.id = es.exam_id

      JOIN school_erp.students st
        ON st.school_id = r.school_id
        AND st.id = r.student_id

      JOIN school_erp.subjects sub
        ON sub.school_id = es.school_id
        AND sub.id = es.subject_id

      JOIN school_erp.sections sec
        ON sec.school_id = es.school_id
        AND sec.id = es.section_id

      JOIN school_erp.classes cls
        ON cls.school_id = sec.school_id
        AND cls.id = sec.class_id

      WHERE ${resultConditions(actor, filters)}
    )
  `;
}

// Student-level totals and weighted percentage

function performanceDataset(
  actor: CommunicationActor,
  filters: AcademicPerformanceQuery
) {
  return Prisma.sql`
    WITH ${publishedMarks(actor, filters)},

    expected_subjects AS (
      SELECT
        section_id,
        COUNT(*)::integer AS expected_count

      FROM school_erp.exam_subjects

      WHERE school_id = ${actor.schoolId}::uuid
        AND exam_id = ${filters.exam_id}::uuid

      GROUP BY section_id
    ),

    performance AS (
      SELECT
        m.student_id,
        m.student_name,
        m.admission_no,
        m.class_id,
        m.class_name,
        m.section_id,
        m.section_name,

        COUNT(*)::integer AS subject_count,

        COUNT(*) FILTER (
          WHERE m.passed
        )::integer AS passed_subjects,

        COUNT(*) FILTER (
          WHERE m.attendance_status = 'absent'
        )::integer AS absent_subjects,

        SUM(m.max_marks) AS maximum_marks,

        SUM(m.effective_marks) AS obtained_marks,

        CASE
          WHEN BOOL_AND(m.evaluated)
            AND COUNT(*) = e.expected_count

          THEN ROUND(
            SUM(m.effective_marks) * 100
            / NULLIF(SUM(m.max_marks), 0),
            2
          )

          ELSE NULL
        END AS percentage,

        CASE
          WHEN NOT BOOL_AND(m.evaluated)
            OR COUNT(*) <> e.expected_count
          THEN 'incomplete'

          WHEN BOOL_AND(m.passed)
          THEN 'pass'

          ELSE 'fail'
        END AS result_status

      FROM marks m

      JOIN expected_subjects e
        ON e.section_id = m.section_id

      GROUP BY
        m.student_id,
        m.student_name,
        m.admission_no,
        m.class_id,
        m.class_name,
        m.section_id,
        m.section_name,
        e.expected_count
    )
  `;
}

// 1. Academic Overview

export async function getAcademicOverview(
  actor: CommunicationActor,
  filters: AcademicOverviewQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const academicYear = await requireReportYear(
      tx,
      actor.schoolId,
      filters.academic_year_id
    );

    const rows = await tx.$queryRaw<unknown[]>(Prisma.sql`
      SELECT
        (
          SELECT COUNT(DISTINCT student_id)::integer
          FROM school_erp.student_enrollments
          WHERE school_id = ${actor.schoolId}::uuid
            AND academic_year_id =
              ${filters.academic_year_id}::uuid
        ) AS total_enrolled_students,

        (
          SELECT COUNT(DISTINCT student_id)::integer
          FROM school_erp.student_enrollments
          WHERE school_id = ${actor.schoolId}::uuid
            AND academic_year_id =
              ${filters.academic_year_id}::uuid
            AND status = 'active'
        ) AS active_enrollments,

        (
          SELECT COUNT(DISTINCT class_id)::integer
          FROM school_erp.student_enrollments
          WHERE school_id = ${actor.schoolId}::uuid
            AND academic_year_id =
              ${filters.academic_year_id}::uuid
        ) AS enrolled_classes,

        (
          SELECT COUNT(DISTINCT section_id)::integer
          FROM school_erp.student_enrollments
          WHERE school_id = ${actor.schoolId}::uuid
            AND academic_year_id =
              ${filters.academic_year_id}::uuid
        ) AS enrolled_sections,

        (
          SELECT COUNT(DISTINCT subject_id)::integer
          FROM school_erp.class_subjects
          WHERE school_id = ${actor.schoolId}::uuid
            AND academic_year_id =
              ${filters.academic_year_id}::uuid
        ) AS assigned_subjects,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.exams
          WHERE school_id = ${actor.schoolId}::uuid
            AND academic_year_id =
              ${filters.academic_year_id}::uuid
        ) AS total_exams,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.exams
          WHERE school_id = ${actor.schoolId}::uuid
            AND academic_year_id =
              ${filters.academic_year_id}::uuid
            AND status = 'published'
        ) AS published_exams
    `);

    const exams = await tx.$queryRaw(Prisma.sql`
      SELECT
        id,
        name,
        exam_type,
        start_date,
        end_date,
        status
      FROM school_erp.exams
      WHERE school_id = ${actor.schoolId}::uuid
        AND academic_year_id =
          ${filters.academic_year_id}::uuid
      ORDER BY start_date DESC NULLS LAST, id
    `);

    return {
      academic_year: academicYear,
      summary: rows[0],
      examinations: exams,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 2. Class-wise Performance

export async function getClassPerformance(
  actor: CommunicationActor,
  filters: AcademicPerformanceQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const exam = await requirePublishedExam(
      tx,
      actor.schoolId,
      filters.academic_year_id,
      filters.exam_id
    );

    const records = await tx.$queryRaw(Prisma.sql`
      ${performanceDataset(actor, filters)}

      SELECT
        class_id,
        class_name,

        COUNT(*)::integer AS total_results,

        COUNT(*) FILTER (
          WHERE result_status = 'pass'
        )::integer AS passed_students,

        COUNT(*) FILTER (
          WHERE result_status = 'fail'
        )::integer AS failed_students,

        COUNT(*) FILTER (
          WHERE result_status = 'incomplete'
        )::integer AS incomplete_results,

        ROUND(
          AVG(percentage),
          2
        )::text AS average_percentage,

        ROUND(
          MAX(percentage),
          2
        )::text AS highest_percentage,

        ROUND(
          100.0 * COUNT(*) FILTER (
            WHERE result_status = 'pass'
          )
          / NULLIF(
            COUNT(*) FILTER (
              WHERE result_status IN ('pass', 'fail')
            ),
            0
          ),
          2
        )::text AS pass_percentage

      FROM performance

      GROUP BY class_id, class_name

      ORDER BY class_name
    `);

    return {
      examination: exam,
      records,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 3. Subject-wise Performance

export async function getSubjectPerformance(
  actor: CommunicationActor,
  filters: AcademicPerformanceQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const exam = await requirePublishedExam(
      tx,
      actor.schoolId,
      filters.academic_year_id,
      filters.exam_id
    );

    const records = await tx.$queryRaw(Prisma.sql`
      WITH ${publishedMarks(actor, filters)}

      SELECT
        class_id,
        class_name,
        subject_id,
        subject_name,

        COUNT(*)::integer AS total_students,

        COUNT(*) FILTER (
          WHERE attendance_status = 'present'
            AND evaluated
        )::integer AS appeared_students,

        COUNT(*) FILTER (
          WHERE attendance_status = 'absent'
        )::integer AS absent_students,

        COUNT(*) FILTER (
          WHERE passed
        )::integer AS passed_students,

        COUNT(*) FILTER (
          WHERE evaluated AND NOT passed
        )::integer AS failed_students,

        ROUND(
          AVG(
            marks_obtained * 100
            / NULLIF(max_marks, 0)
          ) FILTER (
            WHERE attendance_status = 'present'
              AND evaluated
          ),
          2
        )::text AS average_percentage,

        ROUND(
          MAX(
            marks_obtained * 100
            / NULLIF(max_marks, 0)
          ),
          2
        )::text AS highest_percentage,

        ROUND(
          100.0 * COUNT(*) FILTER (
            WHERE passed
          )
          / NULLIF(
            COUNT(*) FILTER (
              WHERE evaluated
            ),
            0
          ),
          2
        )::text AS pass_percentage

      FROM marks

      GROUP BY
        class_id,
        class_name,
        subject_id,
        subject_name

      ORDER BY class_name, subject_name
    `);

    return {
      examination: exam,
      records,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 4. Individual Student Performance

export async function getStudentPerformance(
  actor: CommunicationActor,
  filters: StudentPerformanceQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const exam = await requirePublishedExam(
      tx,
      actor.schoolId,
      filters.academic_year_id,
      filters.exam_id
    );

    const summaries = await tx.$queryRaw<unknown[]>(Prisma.sql`
      ${performanceDataset(actor, filters)}

      SELECT
        *,
        percentage::text AS percentage,
        maximum_marks::text AS maximum_marks,
        obtained_marks::text AS obtained_marks

      FROM performance

      WHERE student_id = ${filters.student_id}::uuid
    `);

    if (!summaries.length) {
      throw new StudentError(
        404,
        "Published student result not found"
      );
    }

    const subjects = await tx.$queryRaw(Prisma.sql`
      WITH ${publishedMarks(actor, filters)}

      SELECT
        subject_id,
        subject_name,
        section_id,
        section_name,
        max_marks::text AS max_marks,
        pass_marks::text AS pass_marks,
        marks_obtained::text AS marks_obtained,
        attendance_status,
        grade,

        CASE
          WHEN NOT evaluated THEN 'incomplete'
          WHEN passed THEN 'pass'
          ELSE 'fail'
        END AS result_status

      FROM marks

      WHERE student_id = ${filters.student_id}::uuid

      ORDER BY subject_name, section_id
    `);

    return {
      examination: exam,
      summaries,
      subjects,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 5. Section-wise Rank Report

export async function getRankReport(
  actor: CommunicationActor,
  filters: RankReportQuery
) {
  requireReportAdmin(actor);

  return prisma.$transaction(async tx => {
    const exam = await requirePublishedExam(
      tx,
      actor.schoolId,
      filters.academic_year_id,
      filters.exam_id
    );

    const base = Prisma.sql`
      ${performanceDataset(actor, filters)},

      ranked AS (
        SELECT
          *,

          DENSE_RANK() OVER (
            PARTITION BY section_id
            ORDER BY
              obtained_marks
                / NULLIF(maximum_marks, 0) DESC
          )::integer AS rank

        FROM performance

        WHERE result_status = 'pass'
          AND percentage IS NOT NULL
      )
    `;

    const records = await tx.$queryRaw(Prisma.sql`
      ${base}

      SELECT
        *,
        percentage::text AS percentage,
        maximum_marks::text AS maximum_marks,
        obtained_marks::text AS obtained_marks

      FROM ranked

      ORDER BY class_name, section_name, rank, student_id

      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      ${base}
      SELECT COUNT(*)::integer AS total
      FROM ranked
    `);

    const total = counts[0]?.total ?? 0;

    return {
      examination: exam,
      ranking_method: "section_wise_dense_rank",
      eligible_results: "complete_passed_results",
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
