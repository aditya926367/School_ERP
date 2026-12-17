import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import type {
  CreateStudentInput,
  UpdateStudentInput,
  EnrollmentInput,
  UpdateEnrollmentInput,
  StudentQueryInput,
  GuardianLinkInput,
  StudentDocumentInput,
} from "../validations/admin/student.validation";

export class StudentError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "StudentError";
  }
}

export function toDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

// Student response with academic information
const studentInclude = {
  campuses: {
    select: {
      id: true,
      name: true,
    },
  },

  student_enrollments: {
    include: {
      academic_years: {
        select: {
          id: true,
          name: true,
          is_current: true,
        },
      },

      classes: {
        select: {
          id: true,
          name: true,
        },
      },

      sections: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
} satisfies Prisma.studentsInclude;

// Find student within authenticated school
async function requireStudent(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string
) {
  const student = await tx.students.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: studentId,
      },
    },
  });

  if (!student) {
    throw new StudentError(404, "Student not found");
  }

  return student;
}

// Validate campus
async function validateCampus(
  tx: Prisma.TransactionClient,
  schoolId: string,
  campusId?: string | null
) {
  if (!campusId) return;

  const campus = await tx.campuses.findFirst({
    where: {
      id: campusId,
      school_id: schoolId,
    },
  });

  if (!campus) {
    throw new StudentError(404, "Campus not found");
  }
}

// Validate existing uploaded file
export async function validateFile(
  tx: Prisma.TransactionClient,
  schoolId: string,
  fileId?: string | null
) {
  if (!fileId) return;

  const file = await tx.file_assets.findFirst({
    where: {
      id: fileId,
      school_id: schoolId,
    },
    select: {
      id: true,
    },
  });

  if (!file) {
    throw new StudentError(404, "File not found");
  }
}

// Validate academic year
export async function validateAcademicYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId?: string | null
) {
  if (!yearId) return;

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
}

// Validate class and section
export async function validateClassSection(
  tx: Prisma.TransactionClient,
  schoolId: string,
  classId: string,
  sectionId: string,
  campusId: string | null
) {
  const schoolClass = await tx.classes.findFirst({
    where: {
      id: classId,
      school_id: schoolId,
      status: "active",
    },
  });

  if (!schoolClass) {
    throw new StudentError(404, "Active class not found");
  }

  if (
    schoolClass.campus_id &&
    schoolClass.campus_id !== campusId
  ) {
    throw new StudentError(
      400,
      "Class does not belong to student campus"
    );
  }

  const section = await tx.sections.findFirst({
    where: {
      id: sectionId,
      school_id: schoolId,
      class_id: classId,
      status: "active",
    },
  });

  if (!section) {
    throw new StudentError(
      400,
      "Section does not belong to the selected class"
    );
  }

  return section;
}

// Validate capacity and duplicate roll numbers
export async function validateEnrollmentAvailability(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  sectionId: string,
  capacity: number | null,
  rollNo?: string | null,
  excludeId?: string
) {
  const where = {
    school_id: schoolId,
    academic_year_id: yearId,
    section_id: sectionId,
    ...(excludeId && {
      id: { not: excludeId },
    }),
  };

  if (capacity !== null) {
    const total = await tx.student_enrollments.count({
      where: {
        ...where,
        status: "active",
      },
    });

    if (total >= capacity) {
      throw new StudentError(
        409,
        "Section capacity has been reached"
      );
    }
  }

  if (rollNo) {
    const duplicate = await tx.student_enrollments.findFirst({
      where: {
        ...where,
        roll_no: {
          equals: rollNo,
          mode: "insensitive",
        },
      },
    });

    if (duplicate) {
      throw new StudentError(
        409,
        "Roll number already exists in this section"
      );
    }
  }
}

// 1. Get students
export async function getStudents(
  schoolId: string,
  filters: StudentQueryInput
) {
  const where: Prisma.studentsWhereInput = {
    school_id: schoolId,
  };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.campus_id) {
    where.campus_id = filters.campus_id;
  }

  if (filters.search) {
    where.OR = [
      {
        first_name: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
      {
        last_name: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
      {
        admission_no: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
    ];
  }

  if (
    filters.academic_year_id ||
    filters.class_id ||
    filters.section_id
  ) {
    where.student_enrollments = {
      some: {
        academic_year_id: filters.academic_year_id,
        class_id: filters.class_id,
        section_id: filters.section_id,
      },
    };
  }

  const [students, total] = await prisma.$transaction(
    [
      prisma.students.findMany({
        where,
        include: studentInclude,
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,

        orderBy: [
          { first_name: "asc" },
          { id: "asc" },
        ],
      }),

      prisma.students.count({ where }),
    ],
    {
      isolationLevel: "RepeatableRead",
    }
  );

  return {
    students,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

// 2. Get student details
export async function getStudentById(
  schoolId: string,
  studentId: string
) {
  const student = await prisma.students.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: studentId,
      },
    },

    include: {
      ...studentInclude,

      student_guardians: {
        include: {
          parents_guardians: true,
        },
      },

      student_documents: true,
    },
  });

  if (!student) {
    throw new StudentError(404, "Student not found");
  }

  return student;
}

// Create enrollment inside a transaction
async function createEnrollmentRecord(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  data: EnrollmentInput
) {
  const student = await requireStudent(
    tx,
    schoolId,
    studentId
  );

  if (student.status !== "active") {
    throw new StudentError(
      409,
      "Only active students can be enrolled"
    );
  }

  await validateAcademicYear(
    tx,
    schoolId,
    data.academic_year_id
  );

  const section = await validateClassSection(
    tx,
    schoolId,
    data.class_id,
    data.section_id,
    student.campus_id
  );

  await validateEnrollmentAvailability(
    tx,
    schoolId,
    data.academic_year_id,
    data.section_id,
    section.capacity,
    data.roll_no
  );

  return tx.student_enrollments.create({
    data: {
      school_id: schoolId,
      student_id: studentId,
      academic_year_id: data.academic_year_id,
      class_id: data.class_id,
      section_id: data.section_id,
      roll_no: data.roll_no,
      status: "active",
    },
  });
}

// Shared student creation for direct registration
// and admission conversion
export async function createStudentRecord(
  tx: Prisma.TransactionClient,
  schoolId: string,
  data: CreateStudentInput
) {
  await validateCampus(tx, schoolId, data.campus_id);

  await validateFile(tx, schoolId, data.photo_file_id);

  const student = await tx.students.create({
    data: {
      school_id: schoolId,
      admission_no: data.admission_no,
      first_name: data.first_name,
      last_name: data.last_name,

      date_of_birth: data.date_of_birth
        ? toDate(data.date_of_birth)
        : null,

      gender: data.gender,
      campus_id: data.campus_id,
      photo_file_id: data.photo_file_id,
      status: data.status ?? "active",
    },
  });

  if (data.enrollment) {
    await createEnrollmentRecord(
      tx,
      schoolId,
      student.id,
      data.enrollment
    );
  }

  return tx.students.findUniqueOrThrow({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: student.id,
      },
    },
    include: studentInclude,
  });
}

// 3. Create student
export async function createStudent(
  schoolId: string,
  data: CreateStudentInput
) {
  return prisma.$transaction(
    (tx) => createStudentRecord(tx, schoolId, data),
    {
      isolationLevel: "Serializable",
    }
  );
}

// 4. Update student
export async function updateStudent(
  schoolId: string,
  studentId: string,
  data: UpdateStudentInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireStudent(
        tx,
        schoolId,
        studentId
      );

      await validateCampus(
        tx,
        schoolId,
        data.campus_id
      );

      await validateFile(
        tx,
        schoolId,
        data.photo_file_id
      );

      if (
        data.campus_id !== undefined &&
        data.campus_id !== existing.campus_id
      ) {
        const incompatibleEnrollment =
          await tx.student_enrollments.findFirst({
            where: {
              school_id: schoolId,
              student_id: studentId,
              status: "active",

              classes: {
                campus_id: {
                  not: null,
                },

                NOT: {
                  campus_id: data.campus_id,
                },
              },
            },
          });

        if (incompatibleEnrollment) {
          throw new StudentError(
            409,
            "Resolve existing campus-specific enrollment first"
          );
        }
      }

      const student = await tx.students.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: studentId,
          },
        },

        data: {
          admission_no: data.admission_no,
          first_name: data.first_name,
          last_name: data.last_name,
          gender: data.gender,
          campus_id: data.campus_id,
          photo_file_id: data.photo_file_id,
          status: data.status,

          date_of_birth:
            data.date_of_birth === undefined
              ? undefined
              : data.date_of_birth === null
                ? null
                : toDate(data.date_of_birth),
        },

        include: studentInclude,
      });

      if (
        data.status &&
        data.status !== "active"
      ) {
        await tx.student_enrollments.updateMany({
          where: {
            school_id: schoolId,
            student_id: studentId,
            status: "active",
          },

          data: {
            status:
              data.status === "graduated"
                ? "completed"
                : data.status,
          },
        });
      }

      return tx.students.findUniqueOrThrow({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: student.id,
          },
        },
        include: studentInclude,
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// 5. Get enrollment history
export async function getEnrollments(
  schoolId: string,
  studentId: string
) {
  await requireStudent(prisma, schoolId, studentId);

  return prisma.student_enrollments.findMany({
    where: {
      school_id: schoolId,
      student_id: studentId,
    },

    include: {
      classes: true,
      sections: true,
      academic_years: true,
    },

    orderBy: {
      academic_years: {
        start_date: "desc",
      },
    },
  });
}

// 6. Add enrollment
export async function createEnrollment(
  schoolId: string,
  studentId: string,
  data: EnrollmentInput
) {
  return prisma.$transaction(
    (tx) =>
      createEnrollmentRecord(
        tx,
        schoolId,
        studentId,
        data
      ),
    {
      isolationLevel: "Serializable",
    }
  );
}

// 7. Update enrollment
export async function updateEnrollment(
  schoolId: string,
  studentId: string,
  enrollmentId: string,
  data: UpdateEnrollmentInput
) {
  return prisma.$transaction(
    async (tx) => {
      const student = await requireStudent(
        tx,
        schoolId,
        studentId
      );

      const existing =
        await tx.student_enrollments.findFirst({
          where: {
            id: enrollmentId,
            school_id: schoolId,
            student_id: studentId,
          },
        });

      if (!existing) {
        throw new StudentError(
          404,
          "Enrollment not found"
        );
      }

      await validateAcademicYear(
        tx,
        schoolId,
        existing.academic_year_id
      );

      const classId = data.class_id ?? existing.class_id;

      const sectionId =
        data.section_id ?? existing.section_id;

      const status = data.status ?? existing.status;

      const rollNo =
        data.roll_no === undefined
          ? existing.roll_no
          : data.roll_no;

      if (!sectionId) {
        throw new StudentError(
          400,
          "Section is required"
        );
      }

      if (
        status === "active" &&
        student.status !== "active"
      ) {
        throw new StudentError(
          409,
          "Student account is not active"
        );
      }

      const section = await validateClassSection(
        tx,
        schoolId,
        classId,
        sectionId,
        student.campus_id
      );

      await validateEnrollmentAvailability(
        tx,
        schoolId,
        existing.academic_year_id,
        sectionId,
        status === "active"
          ? section.capacity
          : null,
        rollNo,
        enrollmentId
      );

      return tx.student_enrollments.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: enrollmentId,
          },
        },

        data: {
          class_id: classId,
          section_id: sectionId,
          roll_no: rollNo,
          status,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// 8. Link existing guardian
export async function linkGuardian(
  schoolId: string,
  studentId: string,
  data: GuardianLinkInput
) {
  return prisma.$transaction(
    async (tx) => {
      await requireStudent(tx, schoolId, studentId);

      const guardian =
        await tx.parents_guardians.findUnique({
          where: {
            school_id_id: {
              school_id: schoolId,
              id: data.guardian_id,
            },
          },
        });

      if (!guardian) {
        throw new StudentError(
          404,
          "Guardian not found"
        );
      }

      if (data.is_primary) {
        await tx.student_guardians.updateMany({
          where: {
            school_id: schoolId,
            student_id: studentId,
            is_primary: true,
          },
          data: {
            is_primary: false,
          },
        });
      }

      return tx.student_guardians.upsert({
        where: {
          school_id_student_id_guardian_id: {
            school_id: schoolId,
            student_id: studentId,
            guardian_id: data.guardian_id,
          },
        },

        create: {
          school_id: schoolId,
          student_id: studentId,
          guardian_id: data.guardian_id,
          is_primary: data.is_primary,
        },

        update: {
          is_primary: data.is_primary,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// 9. Unlink guardian
export async function unlinkGuardian(
  schoolId: string,
  studentId: string,
  guardianId: string
) {
  const result =
    await prisma.student_guardians.deleteMany({
      where: {
        school_id: schoolId,
        student_id: studentId,
        guardian_id: guardianId,
      },
    });

  if (result.count === 0) {
    throw new StudentError(
      404,
      "Guardian relationship not found"
    );
  }
}

// 10. Link student document
export async function addStudentDocument(
  schoolId: string,
  studentId: string,
  data: StudentDocumentInput
) {
  return prisma.$transaction(
    async (tx) => {
      await requireStudent(tx, schoolId, studentId);

      await validateFile(
        tx,
        schoolId,
        data.file_asset_id
      );

      const existing =
        await tx.student_documents.findFirst({
          where: {
            school_id: schoolId,
            student_id: studentId,
            file_asset_id: data.file_asset_id,
          },
        });

      if (existing) {
        throw new StudentError(
          409,
          "Document already linked"
        );
      }

      return tx.student_documents.create({
        data: {
          school_id: schoolId,
          student_id: studentId,
          file_asset_id: data.file_asset_id,
          doc_type: data.doc_type,
          title: data.title,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

export async function linkStudentAccount(
  schoolId: string,
  studentId: string,
  userId: string | null
) {
  return prisma.$transaction(
    async (tx) => {
      const student = await requireStudent(
        tx,
        schoolId,
        studentId
      );

      if (userId) {
        if (student.status !== "active") {
          throw new StudentError(
            409,
            "Student must be active"
          );
        }

        const user = await tx.users.findFirst({
          where: {
            school_id: schoolId,
            id: userId,
            status: "active",

            user_roles: {
              some: {
                roles: {
                  role_code: "student",
                },
              },
            },
          },
        });

        if (!user) {
          throw new StudentError(
            400,
            "An active student user account is required"
          );
        }
      }

      const updated = await tx.students.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: studentId,
          },
        },

        data: {
          user_id: userId,
        },

        select: {
          id: true,
          admission_no: true,
          first_name: true,
          last_name: true,
          user_id: true,
          status: true,
        },
      });

      if (student.user_id !== userId) {
        const affectedUsers = [
          student.user_id,
          userId,
        ].filter(
          (id): id is string => typeof id === "string"
        );

        await tx.user_sessions.updateMany({
          where: {
            school_id: schoolId,
            user_id: {
              in: affectedUsers,
            },
            revoked_at: null,
          },

          data: {
            revoked_at: new Date(),
          },
        });
      }

      return updated;
    },

    {
      isolationLevel: "Serializable",
    }
  );
}