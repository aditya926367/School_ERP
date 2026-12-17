import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
  validateFile,
} from "./student.service";

import {
  loadSchoolTimeZone,
  schoolDateString,
} from "./attendance.service";
import * as parentRead from "./parent-read.service";
import { isJsonQueryReady } from "../lib/prisma-json-query";

import type {
  CreateParentInput,
  UpdateParentInput,
  ParentQueryInput,
  GuardianDocumentInput,
} from "../validations/parent/parent.validation";

// ==========================================
// SAFE RESPONSE
// ==========================================

const childrenSelect = {
  is_primary: true,

  students: {
    select: {
      id: true,
      admission_no: true,
      first_name: true,
      last_name: true,
      status: true,
      photo_file_id: true,

      student_enrollments: {
        where: {
          status: "active",

          academic_years: {
            is_current: true,
          },
        },

        select: {
          id: true,
          roll_no: true,

          academic_years: {
            select: {
              id: true,
              name: true,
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
    },
  },
} satisfies Prisma.student_guardiansSelect;

const parentInclude = {
  users: {
    select: {
      id: true,
      username: true,
      full_name: true,
      email: true,
      status: true,
    },
  },

  student_guardians: {
    select: childrenSelect,
  },
} satisfies Prisma.parents_guardiansInclude;

// ==========================================
// HELPER: FIND PARENT
// ==========================================

async function requireParent(
  tx: Prisma.TransactionClient,
  schoolId: string,
  parentId: string
) {
  const parent = await tx.parents_guardians.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: parentId,
      },
    },

    include: parentInclude,
  });

  if (!parent) {
    throw new StudentError(
      404,
      "Parent or guardian not found"
    );
  }

  return parent;
}

// ==========================================
// HELPER: VALIDATE PARENT LOGIN
// ==========================================

async function validateParentUser(
  tx: Prisma.TransactionClient,
  schoolId: string,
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
      "Invalid or inactive parent user account"
    );
  }

  const hasParentRole = user.user_roles.some(
    (item) => item.roles.role_code === "parent"
  );

  if (!hasParentRole) {
    throw new StudentError(
      400,
      "User account must have the parent role"
    );
  }
}

// ==========================================
// 1. GET ALL PARENTS
// ==========================================

export async function getParents(
  schoolId: string,
  filters: ParentQueryInput
) {
  const where: Prisma.parents_guardiansWhereInput = {
    school_id: schoolId,
    relationship: filters.relationship,
  };

  if (filters.login === "with") where.user_id = { not: null };
  if (filters.login === "without") where.user_id = null;

  if (filters.student_id) {
    where.student_guardians = {
      some: {
        student_id: filters.student_id,
      },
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
        phone: {
          contains: filters.search,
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

  // No transaction: on a slow database the page load passed the 5 s
  // transaction limit and the list failed with a 500. Read-only, so the two
  // queries simply run side by side.
  const [parents, total] = await Promise.all([
    prisma.parents_guardians.findMany({
      where,
      include: parentInclude,

      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,

      orderBy: [
        { first_name: "asc" },
        { id: "asc" },
      ],
    }),

    prisma.parents_guardians.count({
      where,
    }),
  ]);

  return {
    parents,

    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

// ==========================================
// 2. GET PARENT BY ID
// ==========================================

export async function getParentById(
  schoolId: string,
  parentId: string
) {
  const parent =
    await prisma.parents_guardians.findUnique({
      where: {
        school_id_id: {
          school_id: schoolId,
          id: parentId,
        },
      },

      include: {
        ...parentInclude,
        guardian_documents: true,
      },
    });

  if (!parent) {
    throw new StudentError(404, "Parent not found");
  }

  return parent;
}

// ==========================================
// 3. CREATE PARENT
// ==========================================

export async function createParent(
  schoolId: string,
  data: CreateParentInput
) {
  return prisma.$transaction(
    async (tx) => {
      await validateParentUser(
        tx,
        schoolId,
        data.user_id
      );

      return tx.parents_guardians.create({
        data: {
          school_id: schoolId,
          ...data,
        },

        include: parentInclude,
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 4. UPDATE PARENT
// ==========================================

export async function updateParent(
  schoolId: string,
  parentId: string,
  data: UpdateParentInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireParent(
        tx,
        schoolId,
        parentId
      );

      await validateParentUser(
        tx,
        schoolId,
        data.user_id
      );

      const parent = await tx.parents_guardians.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: parentId,
          },
        },

        data,

        include: parentInclude,
      });

      // Revoke sessions after changing account linkage

      if (
        data.user_id !== undefined &&
        data.user_id !== existing.user_id
      ) {
        const affectedUsers = [
          existing.user_id,
          data.user_id,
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

      return parent;
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 5. GET LINKED CHILDREN — ADMIN
// ==========================================

export async function getParentChildren(
  schoolId: string,
  parentId: string
) {
  const parent = await requireParent(
    prisma,
    schoolId,
    parentId
  );

  return parent.student_guardians;
}

// ==========================================
// 6. LINK GUARDIAN DOCUMENT
// ==========================================

export async function addGuardianDocument(
  schoolId: string,
  parentId: string,
  data: GuardianDocumentInput
) {
  return prisma.$transaction(
    async (tx) => {
      await requireParent(
        tx,
        schoolId,
        parentId
      );

      await validateFile(
        tx,
        schoolId,
        data.file_asset_id
      );

      const existing =
        await tx.guardian_documents.findFirst({
          where: {
            school_id: schoolId,
            guardian_id: parentId,
            file_asset_id: data.file_asset_id,
          },
        });

      if (existing) {
        throw new StudentError(
          409,
          "Document already linked"
        );
      }

      return tx.guardian_documents.create({
        data: {
          school_id: schoolId,
          guardian_id: parentId,
          file_asset_id: data.file_asset_id,
          doc_type: data.doc_type,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 7. REMOVE DOCUMENT LINK
// ==========================================

export async function removeGuardianDocument(
  schoolId: string,
  parentId: string,
  documentId: string
) {
  const result =
    await prisma.guardian_documents.deleteMany({
      where: {
        school_id: schoolId,
        guardian_id: parentId,
        id: documentId,
      },
    });

  if (result.count === 0) {
    throw new StudentError(
      404,
      "Guardian document not found"
    );
  }
}

// ==========================================
// 8. LOGGED-IN PARENT PROFILE
// ==========================================

export async function getMyParentProfile(
  schoolId: string,
  userId: string
) {
  // Single statement when available (Parent V1.1); otherwise the query below
  if (isJsonQueryReady()) {
    return parentRead.getMyParentProfile(schoolId, userId);
  }

  const parent =
    await prisma.parents_guardians.findFirst({
      where: {
        school_id: schoolId,
        user_id: userId,

        users: {
          status: "active",

          user_roles: {
            some: {
              roles: {
                role_code: "parent",
              },
            },
          },
        },
      },

      include: parentInclude,
    });

  if (!parent) {
    throw new StudentError(
      404,
      "Parent profile is not linked to this account"
    );
  }

  return parent;
}

// ==========================================
// 9. LOGGED-IN PARENT'S CHILDREN
// ==========================================

export async function getMyChildren(
  schoolId: string,
  userId: string
) {
  // Single statement when available (Parent V1.1); otherwise the query below
  if (isJsonQueryReady()) {
    return parentRead.getMyChildren(schoolId, userId);
  }

  const parent = await getMyParentProfile(
    schoolId,
    userId
  );

  return parent.student_guardians;
}

// ==========================================
// 9b. LOGGED-IN PARENT'S SCHOOL CALENDAR
// ==========================================
// The school's today (in the school's timezone) and the current academic
// year, so the Parent portal picks default months and query ranges from
// the server's calendar, not the browser clock. Contains no child data.

export async function getMyParentCalendar(
  schoolId: string,
  userId: string
) {
  // Single statement when available (Parent V1.1); otherwise the query below
  if (isJsonQueryReady()) {
    return parentRead.getMyParentCalendar(schoolId, userId);
  }

  return prisma.$transaction(async (tx) => {
    const parent = await tx.parents_guardians.findFirst({
      where: {
        school_id: schoolId,
        user_id: userId,

        users: {
          status: "active",

          user_roles: {
            some: {
              roles: {
                role_code: "parent",
              },
            },
          },
        },
      },

      select: {
        id: true,
      },
    });

    if (!parent) {
      throw new StudentError(
        404,
        "Parent profile is not linked to this account"
      );
    }

    const timeZone = await loadSchoolTimeZone(tx, schoolId);

    const years = await tx.$queryRaw<
      {
        id: string;
        name: string;
        start_date: string;
        end_date: string;
        status: string;
      }[]
    >(Prisma.sql`
      SELECT id, name, start_date::text, end_date::text, status
      FROM school_erp.academic_years
      WHERE school_id = ${schoolId}::uuid
        AND is_current = true
      LIMIT 1
    `);

    return {
      school_today: schoolDateString(timeZone),
      school_timezone: timeZone,
      academic_year: years[0] ?? null,
    };
  });
}

// ==========================================
// 10. GET SPECIFIC CHILD — OWNERSHIP CHECK
// ==========================================

export async function getMyChildById(
  schoolId: string,
  userId: string,
  studentId: string
) {
  // Single statement when available (Parent V1.1); otherwise the query below
  if (isJsonQueryReady()) {
    return parentRead.getMyChildById(schoolId, userId, studentId);
  }

  const child =
    await prisma.student_guardians.findFirst({
      where: {
        school_id: schoolId,
        student_id: studentId,

        parents_guardians: {
          school_id: schoolId,
          user_id: userId,

          users: {
            status: "active",

            user_roles: {
              some: {
                roles: {
                  role_code: "parent",
                },
              },
            },
          },
        },
      },

      select: childrenSelect,
    });

  if (!child) {
    throw new StudentError(
      404,
      "Student not found"
    );
  }

  return child;
}