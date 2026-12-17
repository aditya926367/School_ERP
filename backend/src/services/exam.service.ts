import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";

import {
  StudentError,
  toDate,
} from "./student.service";

import { requireGrading } from "./grading.service";
import { teacherSectionSubjects } from "./teacher-scope";

import type {
  CreateExamInput,
  UpdateExamInput,
  ExamQueryInput,
  CreateExamSubjectInput,
} from "../validations/common/exam.validation";

export type ExamActor = {
  schoolId: string;
  userId: string;
  roles: string[];
};

function toTime(value: string) {
  return new Date(`1970-01-01T${value}:00.000Z`);
}

export const examSubjectInclude = {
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
} satisfies Prisma.exam_subjectsInclude;

const examInclude = {
  academic_years: {
    select: {
      id: true,
      name: true,
    },
  },

  exam_subjects: {
    include: examSubjectInclude,

    orderBy: [
      { exam_date: "asc" },
      { start_time: "asc" },
    ],
  },
} satisfies Prisma.examsInclude;

export async function requireExam(
  tx: Prisma.TransactionClient,
  schoolId: string,
  examId: string
) {
  const exam = await tx.exams.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: examId,
      },
    },
  });

  if (!exam) {
    throw new StudentError(404, "Examination not found");
  }

  return exam;
}

export async function requireWritableYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string
) {
  const year = await tx.academic_years.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: yearId,
      },
    },
  });

  if (!year) {
    throw new StudentError(404, "Academic year not found");
  }

  if (year.status === "completed") {
    throw new StudentError(409, "Academic year is completed");
  }

  return year;
}

async function validateExamDates(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  startDate: Date,
  endDate: Date
) {
  const year = await requireWritableYear(
    tx, schoolId, yearId
  );

  if (
    endDate < startDate ||
    startDate < year.start_date ||
    endDate > year.end_date
  ) {
    throw new StudentError(
      400,
      "Exam dates must be within the academic year"
    );
  }
}

export async function getExams(
  schoolId: string,
  filters: ExamQueryInput
) {
  return prisma.exams.findMany({
    where: {
      school_id: schoolId,
      academic_year_id: filters.academic_year_id,
      status: filters.status,

      ...(filters.search && {
        name: {
          contains: filters.search,
          mode: "insensitive",
        },
      }),
    },

    include: examInclude,

    orderBy: [
      { start_date: "desc" },
      { id: "asc" },
    ],
  });
}

export async function getExamById(
  schoolId: string,
  examId: string
) {
  const exam = await prisma.exams.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: examId,
      },
    },

    include: examInclude,
  });

  if (!exam) {
    throw new StudentError(404, "Exam not found");
  }

  return exam;
}

export async function createExam(
  schoolId: string,
  data: CreateExamInput
) {
  return prisma.$transaction(
    async (tx) => {
      const startDate = toDate(data.start_date);
      const endDate = toDate(data.end_date);

      await validateExamDates(
        tx,
        schoolId,
        data.academic_year_id,
        startDate,
        endDate
      );

      const scale = await requireGrading(
        tx, schoolId, data.grading_scale_id
      );

      if (scale.status !== "active") {
        throw new StudentError(400, "Grading scale is inactive");
      }

      return tx.exams.create({
        data: {
          school_id: schoolId,
          ...data,
          start_date: startDate,
          end_date: endDate,
          status: "planned",
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

export async function updateExam(
  schoolId: string,
  examId: string,
  data: UpdateExamInput
) {
  return prisma.$transaction(
    async (tx) => {
      const exam = await requireExam(tx, schoolId, examId);

      if (exam.status !== "planned") {
        throw new StudentError(
          409,
          "Only planned exams can be edited"
        );
      }

      const startDate = data.start_date
        ? toDate(data.start_date)
        : exam.start_date;

      const endDate = data.end_date
        ? toDate(data.end_date)
        : exam.end_date;

      if (!startDate || !endDate) {
        throw new StudentError(400, "Exam dates are required");
      }

      await validateExamDates(
        tx,
        schoolId,
        exam.academic_year_id,
        startDate,
        endDate
      );

      if (data.grading_scale_id) {
        const scale = await requireGrading(
          tx, schoolId, data.grading_scale_id
        );

        if (scale.status !== "active") {
          throw new StudentError(400, "Grading scale is inactive");
        }
      }

      const outside = await tx.exam_subjects.count({
        where: {
          school_id: schoolId,
          exam_id: examId,

          OR: [
            { exam_date: { lt: startDate } },
            { exam_date: { gt: endDate } },
          ],
        },
      });

      if (outside > 0) {
        throw new StudentError(
          409,
          "Existing subject schedules fall outside the new dates"
        );
      }

      return tx.exams.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: examId,
          },
        },

        data: {
          ...data,
          start_date: startDate,
          end_date: endDate,
          updated_at: new Date(),
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

export async function addExamSubject(
  schoolId: string,
  examId: string,
  data: CreateExamSubjectInput
) {
  return prisma.$transaction(
    async (tx) => {
      const exam = await requireExam(tx, schoolId, examId);

      if (exam.status !== "planned") {
        throw new StudentError(
          409,
          "Subjects can only be added to planned exams"
        );
      }

      await requireWritableYear(
        tx, schoolId, exam.academic_year_id
      );

      const date = toDate(data.exam_date);

      if (
        !exam.start_date ||
        !exam.end_date ||
        date < exam.start_date ||
        date > exam.end_date
      ) {
        throw new StudentError(
          400,
          "Subject examination date is outside the exam dates"
        );
      }

      const section = await tx.sections.findFirst({
        where: {
          school_id: schoolId,
          id: data.section_id,
          status: "active",
          classes: {
            status: "active",
          },
        },
      });

      if (!section) {
        throw new StudentError(404, "Active section not found");
      }

      const assignment = await tx.class_subjects.findFirst({
        where: {
          school_id: schoolId,
          academic_year_id: exam.academic_year_id,
          class_id: section.class_id,
          subject_id: data.subject_id,

          subjects: {
            status: "active",
          },
        },
      });

      if (!assignment) {
        throw new StudentError(
          400,
          "Subject is not assigned to the selected class"
        );
      }

      const conflict = await tx.exam_subjects.findFirst({
        where: {
          school_id: schoolId,
          section_id: data.section_id,
          exam_date: date,

          exams: {
            academic_year_id: exam.academic_year_id,
          },

          start_time: {
            lt: toTime(data.end_time),
          },

          end_time: {
            gt: toTime(data.start_time),
          },
        },
      });

      if (conflict) {
        throw new StudentError(
          409,
          "Section already has an examination during this time"
        );
      }

      return tx.exam_subjects.create({
        data: {
          school_id: schoolId,
          exam_id: examId,
          ...data,
          exam_date: date,
          start_time: toTime(data.start_time),
          end_time: toTime(data.end_time),
        },

        include: examSubjectInclude,
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

export async function removeExamSubject(
  schoolId: string,
  examId: string,
  examSubjectId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const exam = await requireExam(tx, schoolId, examId);

      if (exam.status !== "planned") {
        throw new StudentError(409, "Exam schedule is locked");
      }

      await requireWritableYear(
        tx, schoolId, exam.academic_year_id
      );

      const count = await tx.exam_results.count({
        where: {
          school_id: schoolId,
          exam_subject_id: examSubjectId,
        },
      });

      if (count > 0) {
        throw new StudentError(409, "Subject contains marks records");
      }

      const result = await tx.exam_subjects.deleteMany({
        where: {
          school_id: schoolId,
          exam_id: examId,
          id: examSubjectId,
        },
      });

      if (!result.count) {
        throw new StudentError(404, "Exam subject not found");
      }
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// Delete an exam. Only a planned exam can be deleted: once it is scheduled,
// the student roster and marks records exist and must be kept.
export async function deleteExam(
  schoolId: string,
  examId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const exam = await requireExam(tx, schoolId, examId);

      if (exam.status !== "planned") {
        throw new StudentError(
          409,
          "Only planned exams can be deleted"
        );
      }

      await requireWritableYear(tx, schoolId, exam.academic_year_id);

      const results = await tx.exam_results.count({
        where: {
          school_id: schoolId,
          exam_subjects: { exam_id: examId },
        },
      });

      if (results > 0) {
        throw new StudentError(409, "Exam contains marks records");
      }

      // exam_subjects are removed with the exam (ON DELETE CASCADE)
      await tx.exams.delete({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: examId,
          },
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// Schedule exam and freeze the student roster.

export async function updateExamStatus(
  schoolId: string,
  examId: string,
  status: "scheduled" | "ongoing" | "completed"
) {
  return prisma.$transaction(
    async (tx) => {
      const exam = await requireExam(tx, schoolId, examId);

      await requireWritableYear(
        tx, schoolId, exam.academic_year_id
      );

      if (exam.status === status) return exam;

      const transitions: Record<string, string> = {
        planned: "scheduled",
        scheduled: "ongoing",
        ongoing: "completed",
      };

      if (transitions[exam.status] !== status) {
        throw new StudentError(409, "Invalid exam status transition");
      }

      if (status === "scheduled") {
        if (!exam.grading_scale_id) {
          throw new StudentError(400, "Grading scale is required");
        }

        const scale = await requireGrading(
          tx, schoolId, exam.grading_scale_id
        );

        if (scale.status !== "active") {
          throw new StudentError(400, "Grading scale is inactive");
        }

        const subjects = await tx.exam_subjects.findMany({
          where: {
            school_id: schoolId,
            exam_id: examId,
          },
        });

        if (!subjects.length) {
          throw new StudentError(400, "Add examination subjects first");
        }

        const existing = await tx.exam_results.count({
          where: {
            school_id: schoolId,
            exam_subjects: {
              exam_id: examId,
            },
          },
        });

        if (existing > 0) {
          throw new StudentError(
            409,
            "Existing exam roster requires reconciliation"
          );
        }

        for (const subject of subjects) {
          if (
            !subject.exam_date ||
            !subject.start_time ||
            !subject.end_time
          ) {
            throw new StudentError(
              400,
              "All examination subjects require complete schedules"
            );
          }

          const students = await tx.student_enrollments.findMany({
            where: {
              school_id: schoolId,
              academic_year_id: exam.academic_year_id,
              section_id: subject.section_id,
              status: "active",

              students: {
                status: "active",
              },
            },

            select: {
              student_id: true,
            },
          });

          if (!students.length) {
            throw new StudentError(
              400,
              "Exam section has no active students"
            );
          }

          await tx.exam_results.createMany({
            data: students.map((student) => ({
              school_id: schoolId,
              exam_subject_id: subject.id,
              student_id: student.student_id,
              attendance_status: "pending",
            })),
          });
        }
      }

      if (status === "completed") {
        const pending = await tx.exam_results.count({
          where: {
            school_id: schoolId,

            exam_subjects: {
              exam_id: examId,
            },

            attendance_status: "pending",
          },
        });

        if (pending > 0) {
          throw new StudentError(
            409,
            "Complete all pending marks before completing the exam"
          );
        }
      }

      return tx.exams.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: examId,
          },
        },

        data: {
          status,
          updated_at: new Date(),
        },
      });
    },
    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}

// Personal examination schedule

export async function getPersonalExamSchedule(
  actor: ExamActor,
  requestedYearId?: string,
  childId?: string
) {
  return prisma.$transaction(
    async (tx) => {
      // No year given: use the current academic year
      let academicYearId = requestedYearId;
      if (!academicYearId) {
        const current = await tx.academic_years.findFirst({
          where: { school_id: actor.schoolId, is_current: true },
          select: { id: true },
        });
        if (!current) return [];
        academicYearId = current.id;
      }

      let where: Prisma.exam_subjectsWhereInput = {
        school_id: actor.schoolId,

        exams: {
          academic_year_id: academicYearId,
          status: {
            in: [
              "scheduled",
              "ongoing",
              "completed",
              "published",
            ],
          },
        },
      };

      if (childId) {
        if (!actor.roles.includes("parent")) {
          throw new StudentError(403, "Parent access required");
        }

        const child = await tx.student_guardians.findFirst({
          where: {
            school_id: actor.schoolId,
            student_id: childId,

            parents_guardians: {
              user_id: actor.userId,
            },
          },
        });

        if (!child) {
          throw new StudentError(404, "Child not found");
        }

        where.exam_results = {
          some: {
            student_id: childId,
          },
        };
      } else if (actor.roles.includes("teacher")) {
        const teacher = await tx.staff.findFirst({
          where: {
            school_id: actor.schoolId,
            user_id: actor.userId,
            status: "active",
            staff_type: "teaching",
          },
        });

        if (!teacher) {
          throw new StudentError(403, "Teacher profile not found");
        }

        // Only the sections + subjects this teacher teaches (section-level
        // assignment rule, same as Enter Marks / My Classes)
        const assignments = await teacherSectionSubjects(tx, {
          schoolId: actor.schoolId,
          staffId: teacher.id,
          campusId: teacher.campus_id,
          yearId: academicYearId,
        });

        if (assignments.length === 0) {
          return [];
        }

        where = {
          ...where,

          OR: assignments.map((assignment) => ({
            section_id: assignment.section_id,
            subject_id: assignment.subject_id,
          })),
        };
      } else if (actor.roles.includes("student")) {
        const student = await tx.students.findFirst({
          where: {
            school_id: actor.schoolId,
            user_id: actor.userId,
            status: "active",
          },
        });

        if (!student) {
          throw new StudentError(403, "Student profile not found");
        }

        where.exam_results = {
          some: {
            student_id: student.id,
          },
        };
      } else {
        throw new StudentError(403, "Exam access denied");
      }

      return tx.exam_subjects.findMany({
        where,

        include: {
          ...examSubjectInclude,

          exams: {
            select: {
              id: true,
              name: true,
              exam_type: true,
              status: true,
            },
          },
        },

        orderBy: [
          { exam_date: "asc" },
          { start_time: "asc" },
        ],
      });
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}