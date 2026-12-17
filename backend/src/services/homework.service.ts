import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
  validateFile,
  toDate,
} from "./student.service";

import type {
  CreateHomeworkInput,
  UpdateHomeworkInput,
  HomeworkQueryInput,
  PersonalHomeworkQueryInput,
  SubmitHomeworkInput,
  EvaluateHomeworkInput,
  HomeworkStatus,
} from "../validations/common/homework.validation";

export type HomeworkActor = {
  schoolId: string;
  userId: string;
  roles: string[];
};

// ==========================================
// COMMON RESPONSE
// ==========================================

export const homeworkInclude = {
  subjects: {
    select: {
      id: true,
      name: true,
      code: true,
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

  staff: {
    select: {
      id: true,
      first_name: true,
      last_name: true,
    },
  },

  academic_years: {
    select: {
      id: true,
      name: true,
    },
  },

  homework_documents: true,
} satisfies Prisma.homeworkInclude;

// ==========================================
// HELPER: CURRENT DATE IN INDIA
// ==========================================

function todayString(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function dateString(value: Date): string {
  return value.toISOString().slice(0, 10);
}

// ==========================================
// HELPER: ACTIVE TEACHER
// ==========================================

async function requireTeacher(
  tx: Prisma.TransactionClient,
  actor: HomeworkActor
) {
  if (!actor.roles.includes("teacher")) {
    throw new StudentError(
      403,
      "Teacher access required"
    );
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
    throw new StudentError(
      403,
      "Active teacher profile not found"
    );
  }

  return teacher;
}

// ==========================================
// HELPER: ACTIVE STUDENT
// ==========================================

async function requireMyStudent(
  tx: Prisma.TransactionClient,
  actor: HomeworkActor
) {
  if (!actor.roles.includes("student")) {
    throw new StudentError(
      403,
      "Student access required"
    );
  }

  const student = await tx.students.findFirst({
    where: {
      school_id: actor.schoolId,
      user_id: actor.userId,
      status: "active",
    },
  });

  if (!student) {
    throw new StudentError(
      403,
      "Active student profile not found"
    );
  }

  return student;
}

// ==========================================
// HELPER: FIND HOMEWORK
// ==========================================

async function requireHomework(
  tx: Prisma.TransactionClient,
  schoolId: string,
  homeworkId: string
) {
  const homework = await tx.homework.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: homeworkId,
      },
    },

    include: homeworkInclude,
  });

  if (!homework) {
    throw new StudentError(
      404,
      "Homework not found"
    );
  }

  return homework;
}

// ==========================================
// HELPER: HOMEWORK OWNER
// ==========================================

async function requireHomeworkOwner(
  tx: Prisma.TransactionClient,
  actor: HomeworkActor,
  homeworkId: string
) {
  const homework = await requireHomework(
    tx,
    actor.schoolId,
    homeworkId
  );

  if (actor.roles.includes("admin")) {
    return homework;
  }

  const teacher = await requireTeacher(tx, actor);

  if (homework.teacher_staff_id !== teacher.id) {
    throw new StudentError(
      403,
      "You do not own this homework"
    );
  }

  return homework;
}

// ==========================================
// HELPER: ACADEMIC YEAR VALIDATION
// ==========================================

async function validateYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  assignedDate?: Date,
  dueDate?: Date | null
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
    throw new StudentError(
      404,
      "Academic year not found"
    );
  }

  if (year.status === "completed") {
    throw new StudentError(
      409,
      "Academic year is completed"
    );
  }

  if (
    assignedDate &&
    (
      assignedDate < year.start_date ||
      assignedDate > year.end_date
    )
  ) {
    throw new StudentError(
      400,
      "Assigned date is outside the academic year"
    );
  }

  if (
    dueDate &&
    (
      dueDate > year.end_date ||
      dueDate < year.start_date
    )
  ) {
    throw new StudentError(
      400,
      "Due date is outside the academic year"
    );
  }
}

// ==========================================
// HELPER: VALIDATE CLASS-SUBJECT ASSIGNMENT
// ==========================================

async function validateAssignment(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  sectionId: string,
  subjectId: string,
  teacherId: string
) {
  const section = await tx.sections.findFirst({
    where: {
      school_id: schoolId,
      id: sectionId,
      status: "active",

      classes: {
        status: "active",
      },
    },

    include: {
      classes: true,
    },
  });

  if (!section) {
    throw new StudentError(
      404,
      "Active section not found"
    );
  }

  const teacher = await tx.staff.findFirst({
    where: {
      school_id: schoolId,
      id: teacherId,
      status: "active",
      staff_type: "teaching",
    },
  });

  if (!teacher) {
    throw new StudentError(
      404,
      "Active teacher not found"
    );
  }

  if (
    section.classes.campus_id &&
    section.classes.campus_id !== teacher.campus_id
  ) {
    throw new StudentError(
      403,
      "Teacher campus does not match class campus"
    );
  }

  const assignment = await tx.class_subjects.findFirst({
    where: {
      school_id: schoolId,
      academic_year_id: yearId,
      class_id: section.class_id,
      subject_id: subjectId,
      teacher_staff_id: teacherId,

      subjects: {
        status: "active",
      },
    },
  });

  if (!assignment) {
    throw new StudentError(
      403,
      "Teacher is not assigned to this class subject"
    );
  }

  return section;
}

// ==========================================
// HELPER: CHECK STUDENT ENROLLMENT
// ==========================================

async function requireEnrollment(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  yearId: string,
  sectionId: string
) {
  const enrollment =
    await tx.student_enrollments.findFirst({
      where: {
        school_id: schoolId,
        student_id: studentId,
        academic_year_id: yearId,
        section_id: sectionId,
        status: "active",

        students: {
          status: "active",
        },
      },
    });

  if (!enrollment) {
    throw new StudentError(
      403,
      "Student is not enrolled in this section"
    );
  }

  return enrollment;
}

// ==========================================
// 1. GET HOMEWORK — ADMIN / TEACHER
// ==========================================

export async function getHomework(
  actor: HomeworkActor,
  filters: HomeworkQueryInput
) {
  return prisma.$transaction(
    async (tx) => {
      const where: Prisma.homeworkWhereInput = {
        school_id: actor.schoolId,

        academic_year_id:
          filters.academic_year_id,

        section_id: filters.section_id,

        subject_id: filters.subject_id,

        status: filters.status,
      };

      if (!actor.roles.includes("admin")) {
        const teacher = await requireTeacher(tx, actor);

        where.teacher_staff_id = teacher.id;
      }

      if (filters.search) {
        where.title = {
          contains: filters.search,
          mode: "insensitive",
        };
      }

      const homework = await tx.homework.findMany({
        where,
        include: homeworkInclude,

        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,

        orderBy: [
          { assigned_date: "desc" },
          { id: "asc" },
        ],
      });

      const total = await tx.homework.count({
        where,
      });

      // Submission progress per homework: class strength (active
      // enrollments of the section) and submissions by status
      const homeworkIds = homework.map((item) => item.id);
      const sectionIds = [
        ...new Set(homework.map((item) => item.section_id)),
      ];

      const submissionCounts = homeworkIds.length
        ? await tx.homework_submissions.groupBy({
          by: ["homework_id", "status"],
          where: {
            school_id: actor.schoolId,
            homework_id: { in: homeworkIds },
          },
          _count: { _all: true },
        })
        : [];

      const strengthCounts = sectionIds.length
        ? await tx.student_enrollments.groupBy({
          by: ["section_id"],
          where: {
            school_id: actor.schoolId,
            academic_year_id: filters.academic_year_id,
            section_id: { in: sectionIds },
            status: "active",
          },
          _count: { _all: true },
        })
        : [];

      const strengthBySection = new Map(
        strengthCounts.map((row) => [row.section_id, row._count._all])
      );

      const countFor = (homeworkId: string, status: string) =>
        submissionCounts.find(
          (row) => row.homework_id === homeworkId && row.status === status
        )?._count._all ?? 0;

      return {
        homework: homework.map((item) => {
          const evaluated = countFor(item.id, "evaluated");

          return {
            ...item,

            submission_stats: {
              total_students:
                strengthBySection.get(item.section_id) ?? 0,
              // evaluated work was submitted first, so it counts here too
              submitted: countFor(item.id, "submitted") + evaluated,
              evaluated,
            },
          };
        }),

        pagination: {
          page: filters.page,
          limit: filters.limit,
          total,
          totalPages: Math.ceil(
            total / filters.limit
          ),
        },
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 2. GET HOMEWORK DETAILS
// ==========================================

export async function getHomeworkById(
  actor: HomeworkActor,
  homeworkId: string
) {
  return prisma.$transaction(
    (tx) =>
      requireHomeworkOwner(
        tx,
        actor,
        homeworkId
      ),
    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 3. CREATE HOMEWORK
// ==========================================

export async function createHomework(
  actor: HomeworkActor,
  data: CreateHomeworkInput
) {
  return prisma.$transaction(
    async (tx) => {
      let teacherId = data.teacher_staff_id;

      if (!actor.roles.includes("admin")) {
        const teacher = await requireTeacher(tx, actor);

        if (teacherId && teacherId !== teacher.id) {
          throw new StudentError(
            403,
            "Cannot create homework for another teacher"
          );
        }

        teacherId = teacher.id;
      }

      if (!teacherId) {
        throw new StudentError(
          400,
          "Teacher ID is required"
        );
      }

      const assignedDate = toDate(data.assigned_date);

      const dueDate = data.due_date
        ? toDate(data.due_date)
        : null;

      await validateYear(
        tx,
        actor.schoolId,
        data.academic_year_id,
        assignedDate,
        dueDate
      );

      await validateAssignment(
        tx,
        actor.schoolId,
        data.academic_year_id,
        data.section_id,
        data.subject_id,
        teacherId
      );

      return tx.homework.create({
        data: {
          school_id: actor.schoolId,
          academic_year_id: data.academic_year_id,
          section_id: data.section_id,
          subject_id: data.subject_id,
          teacher_staff_id: teacherId,
          title: data.title,
          instructions: data.instructions,
          assigned_date: assignedDate,
          due_date: dueDate,
          max_marks: data.max_marks,
          status: data.status,
        },

        include: homeworkInclude,
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 4. UPDATE HOMEWORK
// ==========================================

export async function updateHomework(
  actor: HomeworkActor,
  homeworkId: string,
  data: UpdateHomeworkInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireHomeworkOwner(
        tx,
        actor,
        homeworkId
      );

      if (existing.status === "closed") {
        throw new StudentError(
          409,
          "Closed homework cannot be edited"
        );
      }

      const assignedDate = data.assigned_date
        ? toDate(data.assigned_date)
        : existing.assigned_date;

      const dueDate =
        data.due_date === undefined
          ? existing.due_date
          : data.due_date === null
            ? null
            : toDate(data.due_date);

      if (dueDate && dueDate < assignedDate) {
        throw new StudentError(
          400,
          "Due date cannot precede assigned date"
        );
      }

      await validateYear(
        tx,
        actor.schoolId,
        existing.academic_year_id,
        assignedDate,
        dueDate
      );

      if (
        data.max_marks !== undefined ||
        data.assigned_date !== undefined
      ) {
        const submissions =
          await tx.homework_submissions.count({
            where: {
              school_id: actor.schoolId,
              homework_id: homeworkId,

              submitted_at: {
                not: null,
              },
            },
          });

        if (submissions > 0) {
          throw new StudentError(
            409,
            "Cannot change assigned date or maximum marks after submissions"
          );
        }
      }

      return tx.homework.update({
        where: {
          school_id_id: {
            school_id: actor.schoolId,
            id: homeworkId,
          },
        },

        data: {
          title: data.title,
          instructions: data.instructions,
          assigned_date: assignedDate,
          due_date: dueDate,
          max_marks: data.max_marks,
        },

        include: homeworkInclude,
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 5. UPDATE HOMEWORK STATUS
// ==========================================

export async function updateHomeworkStatus(
  actor: HomeworkActor,
  homeworkId: string,
  status: HomeworkStatus
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireHomeworkOwner(
        tx,
        actor,
        homeworkId
      );

      await validateYear(
        tx,
        actor.schoolId,
        existing.academic_year_id
      );

      if (existing.status === status) {
        return existing;
      }

      const transitions: Record<string, string[]> = {
        draft: ["published"],
        published: ["closed"],
        closed: [],
      };

      if (
        !transitions[existing.status]?.includes(status)
      ) {
        throw new StudentError(
          409,
          "Invalid homework status transition"
        );
      }

      if (status === "published") {
        await validateAssignment(
          tx,
          actor.schoolId,
          existing.academic_year_id,
          existing.section_id,
          existing.subject_id,
          existing.teacher_staff_id
        );
      }

      return tx.homework.update({
        where: {
          school_id_id: {
            school_id: actor.schoolId,
            id: homeworkId,
          },
        },

        data: { status },
        include: homeworkInclude,
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. DELETE DRAFT HOMEWORK
// ==========================================

export async function deleteHomework(
  actor: HomeworkActor,
  homeworkId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireHomeworkOwner(
        tx,
        actor,
        homeworkId
      );

      await validateYear(
        tx,
        actor.schoolId,
        existing.academic_year_id
      );

      if (existing.status !== "draft") {
        throw new StudentError(
          409,
          "Only draft homework can be deleted"
        );
      }

      const submissions =
        await tx.homework_submissions.count({
          where: {
            school_id: actor.schoolId,
            homework_id: homeworkId,
          },
        });

      if (submissions > 0) {
        throw new StudentError(
          409,
          "Homework already has submission records"
        );
      }

      await tx.homework.delete({
        where: {
          school_id_id: {
            school_id: actor.schoolId,
            id: homeworkId,
          },
        },
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 7. LINK HOMEWORK DOCUMENT
// ==========================================

export async function addHomeworkDocument(
  actor: HomeworkActor,
  homeworkId: string,
  fileId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const homework = await requireHomeworkOwner(
        tx,
        actor,
        homeworkId
      );

      await validateYear(
        tx,
        actor.schoolId,
        homework.academic_year_id
      );

      if (homework.status !== "draft") {
        throw new StudentError(
          409,
          "Documents must be linked before publication"
        );
      }

      await validateFile(
        tx,
        actor.schoolId,
        fileId
      );

      if (!actor.roles.includes("admin")) {
        const ownedFile = await tx.file_assets.findFirst({
          where: {
            school_id: actor.schoolId,
            id: fileId,
            uploaded_by_user_id: actor.userId,
          },
          select: { id: true },
        });

        if (!ownedFile) {
          throw new StudentError(
            403,
            "You cannot attach another user's file"
          );
        }
      }

      const duplicate =
        await tx.homework_documents.findFirst({
          where: {
            school_id: actor.schoolId,
            homework_id: homeworkId,
            file_asset_id: fileId,
          },
        });

      if (duplicate) {
        throw new StudentError(
          409,
          "Document already linked"
        );
      }

      return tx.homework_documents.create({
        data: {
          school_id: actor.schoolId,
          homework_id: homeworkId,
          file_asset_id: fileId,
        },
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 8. GET HOMEWORK SUBMISSIONS
// ==========================================

export async function getSubmissions(
  actor: HomeworkActor,
  homeworkId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const homework = await requireHomeworkOwner(
        tx,
        actor,
        homeworkId
      );

      const enrollments =
        await tx.student_enrollments.findMany({
          where: {
            school_id: actor.schoolId,
            academic_year_id:
              homework.academic_year_id,
            section_id: homework.section_id,
            status: "active",
          },

          select: {
            student_id: true,
            roll_no: true,

            students: {
              select: {
                id: true,
                admission_no: true,
                first_name: true,
                last_name: true,
              },
            },
          },
        });

      const submissions =
        await tx.homework_submissions.findMany({
          where: {
            school_id: actor.schoolId,
            homework_id: homeworkId,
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

            homework_submission_documents: true,
          },
        });

      const submissionMap = new Map(
        submissions.map((item) => [
          item.student_id,
          item,
        ])
      );

      const roster = enrollments.map((item) => ({
        student: item.students,
        roll_no: item.roll_no,

        status:
          submissionMap.get(item.student_id)?.status
          ?? "pending",

        submission:
          submissionMap.get(item.student_id)
          ?? null,
      }));

      const enrolledIds = new Set(
        enrollments.map((item) => item.student_id)
      );

      return {
        total_students: roster.length,

        pending: roster.filter(
          (item) => item.status === "pending"
        ).length,

        submitted: roster.filter(
          (item) => item.status === "submitted"
        ).length,

        evaluated: roster.filter(
          (item) => item.status === "evaluated"
        ).length,

        records: roster,

        historical_submissions: submissions.filter(
          (item) => !enrolledIds.has(item.student_id)
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 9. EVALUATE SUBMISSION
// ==========================================

export async function evaluateSubmission(
  actor: HomeworkActor,
  homeworkId: string,
  submissionId: string,
  data: EvaluateHomeworkInput
) {
  return prisma.$transaction(
    async (tx) => {
      const homework = await requireHomeworkOwner(
        tx,
        actor,
        homeworkId
      );

      await validateYear(
        tx,
        actor.schoolId,
        homework.academic_year_id
      );

      if (homework.status === "draft") {
        throw new StudentError(
          409,
          "Draft homework cannot be evaluated"
        );
      }

      const submission =
        await tx.homework_submissions.findFirst({
          where: {
            school_id: actor.schoolId,
            id: submissionId,
            homework_id: homeworkId,
          },
        });

      if (
        !submission ||
        !submission.submitted_at ||
        !["submitted", "evaluated"].includes(
          submission.status
        )
      ) {
        throw new StudentError(
          404,
          "Valid submitted homework not found"
        );
      }

      if (typeof data.marks === "number") {
        if (homework.max_marks === null) {
          throw new StudentError(
            400,
            "This homework does not support numerical marks"
          );
        }

        if (
          new Prisma.Decimal(data.marks)
            .greaterThan(homework.max_marks)
        ) {
          throw new StudentError(
            400,
            "Marks cannot exceed maximum marks"
          );
        }
      }

      return tx.homework_submissions.update({
        where: {
          school_id_id: {
            school_id: actor.schoolId,
            id: submissionId,
          },
        },

        data: {
          marks: data.marks,
          feedback: data.feedback,
          status: "evaluated",
        },
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// HELPER: GET STUDENT HOMEWORK
// ==========================================

async function getStudentHomeworkRecords(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  filters: PersonalHomeworkQueryInput
) {
  const enrollment =
    await tx.student_enrollments.findFirst({
      where: {
        school_id: schoolId,
        student_id: studentId,
        academic_year_id:
          filters.academic_year_id,
        status: "active",
      },
    });

  if (!enrollment?.section_id) {
    throw new StudentError(
      404,
      "Active student enrollment not found"
    );
  }

  const records = await tx.homework.findMany({
    where: {
      school_id: schoolId,
      academic_year_id:
        filters.academic_year_id,
      section_id: enrollment.section_id,
      subject_id: filters.subject_id,

      assigned_date: {
        lte: toDate(todayString()),
      },

      status: {
        in: ["published", "closed"],
      },
    },

    include: {
      ...homeworkInclude,

      homework_submissions: {
        where: {
          school_id: schoolId,
          student_id: studentId,
        },

        include: {
          homework_submission_documents: true,
        },
      },
    },

    orderBy: [
      { assigned_date: "desc" },
      { id: "asc" },
    ],
  });

  return records.map((record) => {
    const {
      homework_submissions,
      ...homework
    } = record;

    const submission =
      homework_submissions[0] ?? null;

    return {
      ...homework,

      submission_status:
        submission?.status ?? "pending",

      submission,
    };
  });
}

// ==========================================
// 10. STUDENT: MY HOMEWORK
// ==========================================

export async function getMyHomework(
  actor: HomeworkActor,
  filters: PersonalHomeworkQueryInput
) {
  return prisma.$transaction(
    async (tx) => {
      const student = await requireMyStudent(
        tx,
        actor
      );

      return getStudentHomeworkRecords(
        tx,
        actor.schoolId,
        student.id,
        filters
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 11. STUDENT: SUBMIT HOMEWORK
// ==========================================

export async function submitHomework(
  actor: HomeworkActor,
  homeworkId: string,
  data: SubmitHomeworkInput
) {
  return prisma.$transaction(
    async (tx) => {
      const student = await requireMyStudent(
        tx,
        actor
      );

      const homework = await requireHomework(
        tx,
        actor.schoolId,
        homeworkId
      );

      if (homework.status !== "published") {
        throw new StudentError(
          409,
          "Homework is not open for submissions"
        );
      }

      await requireEnrollment(
        tx,
        actor.schoolId,
        student.id,
        homework.academic_year_id,
        homework.section_id
      );

      await validateYear(
        tx,
        actor.schoolId,
        homework.academic_year_id
      );

      const today = todayString();

      if (
        today < dateString(homework.assigned_date)
      ) {
        throw new StudentError(
          409,
          "Homework is not available yet"
        );
      }

      if (
        homework.due_date &&
        today > dateString(homework.due_date)
      ) {
        throw new StudentError(
          409,
          "Submission deadline has passed"
        );
      }

      const key = {
        school_id: actor.schoolId,
        homework_id: homeworkId,
        student_id: student.id,
      };

      const existing =
        await tx.homework_submissions.findUnique({
          where: {
            school_id_homework_id_student_id: key,
          },
        });

      if (existing?.status === "evaluated") {
        throw new StudentError(
          409,
          "Evaluated homework cannot be resubmitted"
        );
      }

      return tx.homework_submissions.upsert({
        where: {
          school_id_homework_id_student_id: key,
        },

        create: {
          ...key,
          submission_text: data.submission_text,
          submitted_at: new Date(),
          status: "submitted",
        },

        update: {
          submission_text: data.submission_text,
          submitted_at: new Date(),
          status: "submitted",
          marks: null,
          feedback: null,
        },
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 12. PARENT: CHILD HOMEWORK
// ==========================================

export async function getChildHomework(
  actor: HomeworkActor,
  studentId: string,
  filters: PersonalHomeworkQueryInput
) {
  if (!actor.roles.includes("parent")) {
    throw new StudentError(
      403,
      "Parent access required"
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const relationship =
        await tx.student_guardians.findFirst({
          where: {
            school_id: actor.schoolId,
            student_id: studentId,

            parents_guardians: {
              user_id: actor.userId,

              users: {
                status: "active",
              },
            },
          },
        });

      if (!relationship) {
        throw new StudentError(
          404,
          "Student not found"
        );
      }

      return getStudentHomeworkRecords(
        tx,
        actor.schoolId,
        studentId,
        filters
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}