import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
  validateFile,
  toDate,
} from "./student.service";

import type {
  CreateStaffInput,
  UpdateStaffInput,
  StaffQueryInput,
  StaffStatus,
  TeacherProfileInput,
} from "../validations/admin/teacher.validation";

// Safe response: never include password hashes

const staffInclude = {
  teacher_profiles: true,

  campuses: {
    select: {
      id: true,
      name: true,
    },
  },

  users: {
    select: {
      id: true,
      username: true,
      full_name: true,
      status: true,
    },
  },
} satisfies Prisma.staffInclude;

// Find staff within the authenticated school

async function requireStaff(
  tx: Prisma.TransactionClient,
  schoolId: string,
  staffId: string
) {
  const staff = await tx.staff.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: staffId,
      },
    },
    include: staffInclude,
  });

  if (!staff) {
    throw new StudentError(404, "Staff member not found");
  }

  return staff;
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

// Validate linked login account

async function validateUser(
  tx: Prisma.TransactionClient,
  schoolId: string,
  staffType: string,
  userId?: string | null
) {
  if (!userId) return;

  const user = await tx.users.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: userId,
      },
    },

    select: {
      id: true,
      status: true,

      user_roles: {
        select: {
          roles: {
            select: {
              role_code: true,
            },
          },
        },
      },
    },
  });

  if (!user || user.status !== "active") {
    throw new StudentError(
      400,
      "Invalid or inactive user account"
    );
  }

  const roles = user.user_roles.map(
    (item) => item.roles.role_code
  );

  const allowedRoles =
    staffType === "teaching"
      ? ["teacher"]
      : ["admin", "accountant", "librarian"];

  if (!roles.some((role) => allowedRoles.includes(role))) {
    throw new StudentError(
      400,
      "User role is not compatible with staff type"
    );
  }
}

// Validate active teacher

async function requireTeacher(
  tx: Prisma.TransactionClient,
  schoolId: string,
  staffId: string
) {
  const staff = await requireStaff(
    tx,
    schoolId,
    staffId
  );

  if (
    staff.staff_type !== "teaching" ||
    staff.status !== "active"
  ) {
    throw new StudentError(
      400,
      "An active teaching staff member is required"
    );
  }

  return staff;
}

// Convert nullable dates

function parseOptionalDate(
  value?: string | null
) {
  if (value === undefined) return undefined;
  if (value === null) return null;

  return toDate(value);
}

// ==========================================
// 1. GET ALL STAFF
// ==========================================

export async function getStaff(
  schoolId: string,
  filters: StaffQueryInput
) {
  const where: Prisma.staffWhereInput = {
    school_id: schoolId,
    staff_type: filters.staff_type,
    status: filters.status,
    campus_id: filters.campus_id,
  };

  if (filters.department) {
    where.department = {
      equals: filters.department,
      mode: "insensitive",
    };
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
        staff_code: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
      {
        email: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
    ];
  }

  const [staff, total] = await prisma.$transaction(
    [
      prisma.staff.findMany({
        where,
        include: staffInclude,
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,

        orderBy: [
          { first_name: "asc" },
          { id: "asc" },
        ],
      }),

      prisma.staff.count({ where }),
    ],
    {
      isolationLevel: "RepeatableRead",
    }
  );

  return {
    staff,

    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

// ==========================================
// 2. GET STAFF BY ID
// ==========================================

export async function getStaffById(
  schoolId: string,
  staffId: string
) {
  return requireStaff(prisma, schoolId, staffId);
}

// ==========================================
// 3. CREATE STAFF
// ==========================================

export async function createStaff(
  schoolId: string,
  data: CreateStaffInput
) {
  return prisma.$transaction(
    async (tx) => {
      await validateCampus(
        tx, schoolId, data.campus_id
      );

      await validateUser(
        tx, schoolId, data.staff_type, data.user_id
      );

      await validateFile(
        tx, schoolId, data.photo_file_id
      );

      const {
        teacher_profile,
        date_of_birth,
        joining_date,
        ...fields
      } = data;

      const staff = await tx.staff.create({
        data: {
          ...fields,
          school_id: schoolId,
          status: "active",

          date_of_birth:
            parseOptionalDate(date_of_birth),

          joining_date:
            parseOptionalDate(joining_date),
        },
      });

      if (data.staff_type === "teaching") {
        await tx.teacher_profiles.create({
          data: {
            school_id: schoolId,
            staff_id: staff.id,

            teaching_experience_years:
              teacher_profile?.teaching_experience_years,

            employment_notes:
              teacher_profile?.employment_notes,
          },
        });
      }

      return requireStaff(
        tx, schoolId, staff.id
      );
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 4. UPDATE STAFF
// ==========================================

export async function updateStaff(
  schoolId: string,
  staffId: string,
  data: UpdateStaffInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireStaff(
        tx, schoolId, staffId
      );

      await validateCampus(
        tx, schoolId, data.campus_id
      );

      await validateUser(
        tx,
        schoolId,
        existing.staff_type,
        data.user_id
      );

      await validateFile(
        tx, schoolId, data.photo_file_id
      );

      // Prevent campus reassignment while teaching
      // assignments still exist.

      if (
        data.campus_id !== undefined &&
        data.campus_id !== existing.campus_id
      ) {
        const [sections, subjects] = await Promise.all([
          tx.sections.count({
            where: {
              school_id: schoolId,
              class_teacher_staff_id: staffId,
            },
          }),

          tx.class_subjects.count({
            where: {
              school_id: schoolId,
              teacher_staff_id: staffId,
              academic_years: {
                status: { not: "completed" },
              },
            },
          }),
        ]);

        if (sections > 0 || subjects > 0) {
          throw new StudentError(
            409,
            "Remove current teaching assignments before changing campus"
          );
        }
      }

      const {
        date_of_birth,
        joining_date,
        ...fields
      } = data;

      const updated = await tx.staff.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: staffId,
          },
        },

        data: {
          ...fields,

          date_of_birth:
            parseOptionalDate(date_of_birth),

          joining_date:
            parseOptionalDate(joining_date),

          updated_at: new Date(),
        },

        include: staffInclude,
      });

      if (
        data.user_id !== undefined &&
        data.user_id !== existing.user_id &&
        existing.user_id
      ) {
        await tx.user_sessions.updateMany({
          where: {
            school_id: schoolId,
            user_id: existing.user_id,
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

// ==========================================
// 5. UPDATE STAFF STATUS
// ==========================================

export async function updateStaffStatus(
  schoolId: string,
  staffId: string,
  status: StaffStatus
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireStaff(
        tx, schoolId, staffId
      );

      if (existing.status === status) {
        return existing;
      }

      if (status === "inactive") {
        const [sections, subjects] = await Promise.all([
          tx.sections.count({
            where: {
              school_id: schoolId,
              class_teacher_staff_id: staffId,
            },
          }),

          tx.class_subjects.count({
            where: {
              school_id: schoolId,
              teacher_staff_id: staffId,
              academic_years: {
                status: { not: "completed" },
              },
            },
          }),
        ]);

        if (sections > 0 || subjects > 0) {
          throw new StudentError(
            409,
            "Reassign current classes and subjects before deactivating staff"
          );
        }

        if (existing.user_id) {
          throw new StudentError(
            409,
            "Deactivate or unlink the login account through User Management first"
          );
        }
      }

      return tx.staff.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: staffId,
          },
        },

        data: {
          status,
          updated_at: new Date(),
        },

        include: staffInclude,
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. UPDATE TEACHER PROFILE
// ==========================================

export async function updateTeacherProfile(
  schoolId: string,
  staffId: string,
  data: TeacherProfileInput
) {
  return prisma.$transaction(
    async (tx) => {
      await requireTeacher(
        tx, schoolId, staffId
      );

      return tx.teacher_profiles.upsert({
        where: {
          school_id_staff_id: {
            school_id: schoolId,
            staff_id: staffId,
          },
        },

        create: {
          school_id: schoolId,
          staff_id: staffId,
          ...data,
        },

        update: data,
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 7. ASSIGN CLASS TEACHER
// ==========================================

export async function assignClassTeacher(
  schoolId: string,
  sectionId: string,
  staffId: string | null
) {
  return prisma.$transaction(
    (tx) =>
      assignClassTeacherTx(tx, schoolId, sectionId, staffId),
    {
      isolationLevel: "Serializable",
    }
  );
}

// Same as assignClassTeacher, but runs inside the caller's transaction
// (used when a teacher is created/updated from the Add Teacher form).
export async function assignClassTeacherTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  sectionId: string,
  staffId: string | null
) {
      const section = await tx.sections.findUnique({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: sectionId,
          },
        },

        include: {
          classes: true,
        },
      });

      if (!section) {
        throw new StudentError(404, "Section not found");
      }

      if (staffId) {
        if (
          section.status !== "active" ||
          section.classes.status !== "active"
        ) {
          throw new StudentError(
            409,
            "Class and section must be active"
          );
        }

        const teacher = await requireTeacher(
          tx, schoolId, staffId
        );

        if (
          section.classes.campus_id &&
          section.classes.campus_id !== teacher.campus_id
        ) {
          throw new StudentError(
            400,
            "Teacher belongs to another campus"
          );
        }

        const existingSection =
          await tx.sections.findFirst({
            where: {
              school_id: schoolId,
              class_teacher_staff_id: staffId,
              id: { not: sectionId },
            },
          });

        if (existingSection) {
          throw new StudentError(
            409,
            "Teacher is already assigned to another section"
          );
        }
      }

      // Remove previous teacher profile references

      await tx.teacher_profiles.updateMany({
        where: {
          school_id: schoolId,
          class_teacher_section_id: sectionId,
        },

        data: {
          class_teacher_section_id: null,
        },
      });

      // Update the section

      const updated = await tx.sections.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: sectionId,
          },
        },

        data: {
          class_teacher_staff_id: staffId,
        },
      });

      // Synchronize teacher profile

      if (staffId) {
        await tx.teacher_profiles.upsert({
          where: {
            school_id_staff_id: {
              school_id: schoolId,
              staff_id: staffId,
            },
          },

          create: {
            school_id: schoolId,
            staff_id: staffId,
            class_teacher_section_id: sectionId,
          },

          update: {
            class_teacher_section_id: sectionId,
          },
        });
      }

      return updated;
}

// ==========================================
// 8. ASSIGN SUBJECT TO TEACHER
// ==========================================

export async function assignTeacherSubject(
  schoolId: string,
  classSubjectId: string,
  staffId: string | null
) {
  return prisma.$transaction(
    async (tx) => {
      const assignment =
        await tx.class_subjects.findUnique({
          where: {
            school_id_id: {
              school_id: schoolId,
              id: classSubjectId,
            },
          },

          include: {
            academic_years: true,
            classes: true,
            subjects: true,
          },
        });

      if (!assignment) {
        throw new StudentError(
          404,
          "Class subject assignment not found"
        );
      }

      if (
        assignment.academic_years.status === "completed"
      ) {
        throw new StudentError(
          409,
          "Academic year is completed"
        );
      }

      if (staffId) {
        const teacher = await requireTeacher(
          tx, schoolId, staffId
        );

        if (
          assignment.classes.status !== "active" ||
          assignment.subjects.status !== "active"
        ) {
          throw new StudentError(
            409,
            "Class and subject must be active"
          );
        }

        if (
          assignment.classes.campus_id &&
          assignment.classes.campus_id !== teacher.campus_id
        ) {
          throw new StudentError(
            400,
            "Teacher belongs to another campus"
          );
        }
      }

      return tx.class_subjects.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: classSubjectId,
          },
        },

        data: {
          teacher_staff_id: staffId,
        },

        include: {
          classes: true,
          subjects: true,
          academic_years: true,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 9. GET TEACHER ASSIGNMENTS
// ==========================================

export async function getTeacherAssignments(
  schoolId: string,
  staffId: string
) {
  await requireStaff(prisma, schoolId, staffId);

  const [sections, subjects] = await prisma.$transaction([
    prisma.sections.findMany({
      where: {
        school_id: schoolId,
        class_teacher_staff_id: staffId,
      },

      include: {
        classes: true,
      },
    }),

    prisma.class_subjects.findMany({
      where: {
        school_id: schoolId,
        teacher_staff_id: staffId,
      },

      include: {
        classes: true,
        subjects: true,
        academic_years: true,
      },
    }),
  ]);

  return {
    class_teacher_assignments: sections,
    subject_assignments: subjects,
  };
}