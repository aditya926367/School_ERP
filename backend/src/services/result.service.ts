import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";

import { StudentError } from "./student.service";

import {
  requireExam,
  requireWritableYear,
} from "./exam.service";

import type { ExamActor } from "./exam.service";

import {
  requireGrading,
  calculateGrade,
} from "./grading.service";

import type {
  ResultQueryInput,
} from "../validations/common/result.validation";

export const resultInclude = {
  students: {
    select: {
      id: true,
      admission_no: true,
      first_name: true,
      last_name: true,
    },
  },

  exam_subjects: {
    include: {
      subjects: {
        select: {
          id: true,
          name: true,
        },
      },

      sections: {
        select: {
          id: true,
          name: true,

          classes: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.exam_resultsInclude;

type ResultRow = Prisma.exam_resultsGetPayload<{
  include: typeof resultInclude;
}>;

// ==========================================
// CALCULATE OVERALL RESULT
// ==========================================

export function buildReportCard(
  records: ResultRow[],
  grades: {
    grade: string;
    min_percentage: Prisma.Decimal;
  }[]
) {
  if (!records.length) {
    throw new StudentError(404, "Result not found");
  }

  let totalMaximum = new Prisma.Decimal(0);
  let totalObtained = new Prisma.Decimal(0);

  let pending = false;
  let failed = false;

  const subjects = records.map((record) => {
    const maximum = record.exam_subjects.max_marks;
    const passing = record.exam_subjects.pass_marks;

    totalMaximum = totalMaximum.plus(maximum);

    totalObtained = totalObtained.plus(
      record.marks_obtained ?? 0
    );

    let resultStatus = "pass";

    if (record.attendance_status === "pending") {
      pending = true;
      resultStatus = "pending";
    } else if (record.attendance_status === "absent") {
      failed = true;
      resultStatus = "absent";
    } else if (
      record.marks_obtained === null ||
      record.marks_obtained.lessThan(passing)
    ) {
      failed = true;
      resultStatus = "fail";
    }

    return {
      exam_subject_id: record.exam_subject_id,
      subject: record.exam_subjects.subjects,

      max_marks: maximum.toFixed(2),
      pass_marks: passing.toFixed(2),

      marks_obtained:
        record.marks_obtained?.toFixed(2) ?? null,

      attendance_status: record.attendance_status,
      grade: record.grade,
      remarks: record.remarks,
      result_status: resultStatus,
    };
  });

  const percentage = totalMaximum.greaterThan(0)
    ? totalObtained.div(totalMaximum).mul(100)
    : null;

  const overallStatus = pending
    ? "pending"
    : failed
      ? "fail"
      : "pass";

  return {
    student: records[0].students,
    section: records[0].exam_subjects.sections,

    subjects,

    total_maximum_marks: totalMaximum.toFixed(2),

    total_obtained_marks: totalObtained.toFixed(2),

    percentage:
      pending || percentage === null
        ? null
        : percentage.toDecimalPlaces(2).toNumber(),

    overall_grade:
      pending || percentage === null
        ? null
        : calculateGrade(percentage, grades),

    overall_status: overallStatus,
  };
}

// ==========================================
// ADMIN: PREVIEW EXAM RESULTS
// ==========================================

export async function getExamResults(
  schoolId: string,
  examId: string,
  filters: ResultQueryInput
) {
  return prisma.$transaction(
    async (tx) => {
      const exam = await requireExam(tx, schoolId, examId);

      if (!exam.grading_scale_id) {
        throw new StudentError(409, "Grading scale is missing");
      }

      const scale = await requireGrading(
        tx, schoolId, exam.grading_scale_id
      );

      const records = await tx.exam_results.findMany({
        where: {
          school_id: schoolId,

          exam_subjects: {
            exam_id: examId,
            section_id: filters.section_id,
          },
        },

        include: resultInclude,

        orderBy: [
          { students: { first_name: "asc" } },
          { student_id: "asc" },
        ],
      });

      const grouped = new Map<string, ResultRow[]>();

      for (const record of records) {
        const items = grouped.get(record.student_id) ?? [];

        items.push(record);

        grouped.set(record.student_id, items);
      }

      const results = [...grouped.values()].map(
        (items) =>
          buildReportCard(
            items,
            scale.grading_scale_items
          )
      );

      return {
        exam,
        total_students: results.length,

        passed: results.filter(
          (item) => item.overall_status === "pass"
        ).length,

        failed: results.filter(
          (item) => item.overall_status === "fail"
        ).length,

        pending: results.filter(
          (item) => item.overall_status === "pending"
        ).length,

        results,
      };
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// ADMIN: PUBLISH RESULTS
// ==========================================

export async function publishResults(
  schoolId: string,
  examId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const exam = await requireExam(tx, schoolId, examId);

      await requireWritableYear(
        tx, schoolId, exam.academic_year_id
      );

      if (exam.status !== "completed") {
        throw new StudentError(
          409,
          "Exam must be completed before result publication"
        );
      }

      if (!exam.grading_scale_id) {
        throw new StudentError(409, "Grading scale is missing");
      }

      const scale = await requireGrading(
        tx, schoolId, exam.grading_scale_id
      );

      const records = await tx.exam_results.findMany({
        where: {
          school_id: schoolId,

          exam_subjects: {
            exam_id: examId,
          },
        },

        include: {
          exam_subjects: true,
        },
      });

      if (!records.length) {
        throw new StudentError(400, "No examination results found");
      }

      const publishedAt = new Date();

      for (const record of records) {
        if (record.attendance_status === "pending") {
          throw new StudentError(409, "Pending marks found");
        }

        let grade: string | null = null;

        if (record.attendance_status === "present") {
          if (
            record.marks_obtained === null ||
            record.marks_obtained.lessThan(0) ||
            record.marks_obtained.greaterThan(
              record.exam_subjects.max_marks
            )
          ) {
            throw new StudentError(
              409,
              "Invalid examination marks found"
            );
          }

          const percentage = record.marks_obtained
            .div(record.exam_subjects.max_marks)
            .mul(100);

          grade = calculateGrade(
            percentage,
            scale.grading_scale_items
          );

          if (!grade) {
            throw new StudentError(
              409,
              "Grading scale does not cover all marks"
            );
          }
        }

        await tx.exam_results.update({
          where: {
            id: record.id,
          },

          data: {
            grade,
            published_at: publishedAt,
            updated_at: publishedAt,
          },
        });
      }

      await tx.exams.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: examId,
          },
        },

        data: {
          status: "published",
          published_at: publishedAt,
          updated_at: publishedAt,
        },
      });

      return {
        exam_id: examId,
        published_at: publishedAt,
        published_records: records.length,
      };
    },
    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}

// ==========================================
// STUDENT / PARENT RESULT ACCESS
// ==========================================

async function resolveStudent(
  tx: Prisma.TransactionClient,
  actor: ExamActor,
  childId?: string
) {
  if (childId) {
    if (!actor.roles.includes("parent")) {
      throw new StudentError(403, "Parent access required");
    }

    const relationship = await tx.student_guardians.findFirst({
      where: {
        school_id: actor.schoolId,
        student_id: childId,

        parents_guardians: {
          user_id: actor.userId,
        },
      },
    });

    if (!relationship) {
      throw new StudentError(404, "Student not found");
    }

    return childId;
  }

  if (!actor.roles.includes("student")) {
    throw new StudentError(403, "Student access required");
  }

  const student = await tx.students.findFirst({
    where: {
      school_id: actor.schoolId,
      user_id: actor.userId,
      status: "active",
    },
  });

  if (!student) {
    throw new StudentError(404, "Student profile not found");
  }

  return student.id;
}

export async function getPersonalResults(
  actor: ExamActor,
  academicYearId: string,
  childId?: string
) {
  return prisma.$transaction(
    async (tx) => {
      const studentId = await resolveStudent(
        tx, actor, childId
      );

      const exams = await tx.exams.findMany({
        where: {
          school_id: actor.schoolId,
          academic_year_id: academicYearId,
          status: "published",

          published_at: {
            not: null,
          },

          exam_subjects: {
            some: {
              exam_results: {
                some: {
                  student_id: studentId,

                  published_at: {
                    not: null,
                  },
                },
              },
            },
          },
        },

        orderBy: {
          start_date: "desc",
        },
      });

      return exams;
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}

export async function getPersonalReportCard(
  actor: ExamActor,
  examId: string,
  childId?: string
) {
  return prisma.$transaction(
    async (tx) => {
      const studentId = await resolveStudent(
        tx, actor, childId
      );

      const exam = await requireExam(
        tx, actor.schoolId, examId
      );

      if (
        exam.status !== "published" ||
        !exam.published_at ||
        !exam.grading_scale_id
      ) {
        throw new StudentError(
          404,
          "Published result not found"
        );
      }

      const scale = await requireGrading(
        tx, actor.schoolId, exam.grading_scale_id
      );

      const records = await tx.exam_results.findMany({
        where: {
          school_id: actor.schoolId,
          student_id: studentId,

          published_at: {
            not: null,
          },

          exam_subjects: {
            exam_id: examId,
          },
        },

        include: resultInclude,
      });

      return {
        exam,

        report_card: buildReportCard(
          records,
          scale.grading_scale_items
        ),
      };
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}