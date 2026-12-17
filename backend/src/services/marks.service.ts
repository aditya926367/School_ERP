import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";

import { StudentError } from "./student.service";

import {
  requireGrading,
  calculateGrade,
} from "./grading.service";

import {
  requireWritableYear,
} from "./exam.service";

import type { ExamActor } from "./exam.service";

import { teachesSectionSubject } from "./teacher-scope";

import type {
  BulkMarksInput,
} from "../validations/common/marks.validation";

async function requireSubjectAccess(
  tx: Prisma.TransactionClient,
  actor: ExamActor,
  examSubjectId: string
) {
  const subject = await tx.exam_subjects.findUnique({
    where: {
      school_id_id: {
        school_id: actor.schoolId,
        id: examSubjectId,
      },
    },

    include: {
      exams: true,
      subjects: true,

      sections: {
        include: {
          classes: true,
        },
      },
    },
  });

  if (!subject) {
    throw new StudentError(404, "Exam subject not found");
  }

  if (actor.roles.includes("admin")) {
    return {
      subject,
      staffId: null,
    };
  }

  if (!actor.roles.includes("teacher")) {
    throw new StudentError(403, "Marks access denied");
  }

  const teacher = await tx.staff.findFirst({
    where: {
      school_id: actor.schoolId,
      user_id: actor.userId,
      staff_type: "teaching",
      status: "active",
    },
  });

  if (!teacher) {
    throw new StudentError(403, "Teacher profile not found");
  }

  if (
    subject.sections.classes.campus_id &&
    subject.sections.classes.campus_id !== teacher.campus_id
  ) {
    throw new StudentError(403, "Campus access denied");
  }

  // Section-level check: the teacher must teach this subject in this exact
  // section for the exam's academic year (a section-level assignment to
  // another teacher overrides the class-level teacher). Same rule as
  // My Classes / Results. Applies to reading and saving marks.
  const assigned = await teachesSectionSubject(tx, {
    schoolId: actor.schoolId,
    staffId: teacher.id,
    campusId: teacher.campus_id,
    yearId: subject.exams.academic_year_id,
    sectionId: subject.section_id,
    subjectId: subject.subject_id,
  });

  if (!assigned) {
    throw new StudentError(
      403,
      "You are not assigned to this exam subject"
    );
  }

  return {
    subject,
    staffId: teacher.id,
  };
}

// ==========================================
// GET EXAM MARKS ROSTER
// ==========================================

export async function getMarks(
  actor: ExamActor,
  examSubjectId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const { subject } = await requireSubjectAccess(
        tx, actor, examSubjectId
      );

      const records = await tx.exam_results.findMany({
        where: {
          school_id: actor.schoolId,
          exam_subject_id: examSubjectId,
        },

        include: {
          students: {
            select: {
              id: true,
              admission_no: true,
              first_name: true,
              last_name: true,
            },
          },
        },

        orderBy: [
          { students: { first_name: "asc" } },
          { student_id: "asc" },
        ],
      });

      return {
        exam_subject: subject,
        total_students: records.length,

        pending: records.filter(
          (record) =>
            record.attendance_status === "pending"
        ).length,

        present: records.filter(
          (record) =>
            record.attendance_status === "present"
        ).length,

        absent: records.filter(
          (record) =>
            record.attendance_status === "absent"
        ).length,

        records,
      };
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// BULK MARKS ENTRY
// ==========================================

export async function saveMarks(
  actor: ExamActor,
  examSubjectId: string,
  data: BulkMarksInput
) {
  return prisma.$transaction(
    async (tx) => {
      const {
        subject,
        staffId,
      } = await requireSubjectAccess(
        tx, actor, examSubjectId
      );

      if (subject.exams.status !== "ongoing") {
        throw new StudentError(
          409,
          "Marks can only be entered while the exam is ongoing"
        );
      }

      await requireWritableYear(
        tx,
        actor.schoolId,
        subject.exams.academic_year_id
      );

      if (!subject.exams.grading_scale_id) {
        throw new StudentError(409, "Grading scale is missing");
      }

      const scale = await requireGrading(
        tx,
        actor.schoolId,
        subject.exams.grading_scale_id
      );

      const studentIds = data.records.map(
        (record) => record.student_id
      );

      const existing = await tx.exam_results.findMany({
        where: {
          school_id: actor.schoolId,
          exam_subject_id: examSubjectId,

          student_id: {
            in: studentIds,
          },
        },
      });

      if (existing.length !== studentIds.length) {
        throw new StudentError(
          400,
          "One or more students are not in the exam roster"
        );
      }

      if (existing.some((record) => record.published_at)) {
        throw new StudentError(409, "Published marks are locked");
      }

      const results = [];

      for (const record of data.records) {
        const marks = record.marks_obtained === null
          ? null
          : new Prisma.Decimal(record.marks_obtained);

        if (marks?.greaterThan(subject.max_marks)) {
          throw new StudentError(
            400,
            "Obtained marks cannot exceed maximum marks"
          );
        }

        const percentage = marks === null
          ? null
          : marks.div(subject.max_marks).mul(100);

        const grade = percentage === null
          ? null
          : calculateGrade(
              percentage,
              scale.grading_scale_items
            );

        const result = await tx.exam_results.update({
          where: {
            school_id_exam_subject_id_student_id: {
              school_id: actor.schoolId,
              exam_subject_id: examSubjectId,
              student_id: record.student_id,
            },
          },

          data: {
            attendance_status: record.attendance_status,
            marks_obtained: marks,
            grade,
            remarks: record.remarks,
            entered_by_staff_id: staffId,
            entered_at: new Date(),
            updated_at: new Date(),
          },
        });

        results.push(result);
      }

      return {
        saved_count: results.length,
        records: results,
      };
    },
    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}