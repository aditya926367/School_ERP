import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import { hashPassword } from "../utils/password";

import type {
  CreateUserInput,
  UpdateUserInput,
  UserQueryInput,
  UserStatus,
} from "../validations/admin/user.validation";

export class UserError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "UserError";
  }
}

// ==========================================
// SAFE USER RESPONSE
// ==========================================

const userSelect = {
  id: true,
  school_id: true,
  campus_id: true,
  username: true,
  full_name: true,
  email: true,
  phone: true,
  avatar_url: true,
  status: true,
  last_login_at: true,
  created_at: true,
  updated_at: true,

  user_roles: {
    select: {
      assigned_at: true,

      roles: {
        select: {
          id: true,
          role_code: true,
          role_name: true,
        },
      },
    },
  },
} satisfies Prisma.usersSelect;

// ==========================================
// HELPER: VALIDATE CAMPUS
// ==========================================

async function validateCampus(
  tx: Prisma.TransactionClient,
  schoolId: string,
  campusId?: string | null
) {
  if (!campusId) {
    return;
  }

  const campus = await tx.campuses.findFirst({
    where: {
      id: campusId,
      school_id: schoolId,
    },
    select: {
      id: true,
    },
  });

  if (!campus) {
    throw new UserError(
      404,
      "Campus not found in this school"
    );
  }
}

// ==========================================
// HELPER: VALIDATE ROLES
// ==========================================

async function validateRoles(
  tx: Prisma.TransactionClient,
  schoolId: string,
  roleIds: string[]
) {
  const roles = await tx.roles.findMany({
    where: {
      school_id: schoolId,

      id: {
        in: roleIds,
      },
    },

    select: {
      id: true,
      role_code: true,
    },
  });

  if (roles.length !== roleIds.length) {
    throw new UserError(
      400,
      "One or more roles are invalid for this school"
    );
  }

  return roles;
}

// ==========================================
// HELPER: FIND USER
// ==========================================

async function findUser(
  tx: Prisma.TransactionClient,
  schoolId: string,
  userId: string
) {
  const user = await tx.users.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: userId,
      },
    },

    select: userSelect,
  });

  if (!user) {
    throw new UserError(404, "User not found");
  }

  return user;
}

// ==========================================
// HELPER: REVOKE SESSIONS
// ==========================================

async function revokeUserSessions(
  tx: Prisma.TransactionClient,
  schoolId: string,
  userId: string
) {
  await tx.user_sessions.updateMany({
    where: {
      school_id: schoolId,
      user_id: userId,
      revoked_at: null,
    },

    data: {
      revoked_at: new Date(),
    },
  });
}

// ==========================================
// HELPER: PROTECT LAST ACTIVE ADMIN
// ==========================================

async function ensureAnotherAdmin(
  tx: Prisma.TransactionClient,
  schoolId: string,
  userId: string
) {
  const otherAdmin = await tx.users.findFirst({
    where: {
      school_id: schoolId,

      id: {
        not: userId,
      },

      status: "active",

      user_roles: {
        some: {
          roles: {
            role_code: "admin",
          },
        },
      },
    },

    select: {
      id: true,
    },
  });

  if (!otherAdmin) {
    throw new UserError(
      409,
      "The last active administrator cannot be removed or deactivated"
    );
  }
}

// ==========================================
// 1. GET ALL USERS
// ==========================================

export async function getUsers(
  schoolId: string,
  filters: UserQueryInput
) {
  const where: Prisma.usersWhereInput = {
    school_id: schoolId,
  };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.campus_id) {
    where.campus_id = filters.campus_id;
  }

  if (filters.role_id) {
    where.user_roles = {
      some: {
        role_id: filters.role_id,
      },
    };
  }

  if (filters.search) {
    where.OR = [
      {
        full_name: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
      {
        username: {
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

  const skip = (filters.page - 1) * filters.limit;

  const [users, total] = await prisma.$transaction(
    [
      prisma.users.findMany({
        where,
        select: userSelect,
        skip,
        take: filters.limit,

        orderBy: [
          { created_at: "desc" },
          { id: "asc" },
        ],
      }),

      prisma.users.count({ where }),
    ],
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.RepeatableRead,
    }
  );

  return {
    users,

    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

// ==========================================
// 2. GET USER BY ID
// ==========================================

export async function getUserById(
  schoolId: string,
  userId: string
) {
  return findUser(prisma, schoolId, userId);
}

// ==========================================
// 3. CREATE USER
// ==========================================

export async function createUser(
  schoolId: string,
  data: CreateUserInput
) {
  const passwordHash = await hashPassword(data.password);

  return prisma.$transaction(
    async (tx) => {
      await validateCampus(
        tx,
        schoolId,
        data.campus_id
      );

      await validateRoles(
        tx,
        schoolId,
        data.role_ids
      );

      const user = await tx.users.create({
        data: {
          school_id: schoolId,
          campus_id: data.campus_id,
          username: data.username,
          full_name: data.full_name,
          email: data.email,
          phone: data.phone,
          password_hash: passwordHash,
          password_changed_at: new Date(),
          status: "active",
        },

        select: {
          id: true,
        },
      });

      await tx.user_roles.createMany({
        data: data.role_ids.map((roleId) => ({
          school_id: schoolId,
          user_id: user.id,
          role_id: roleId,
        })),
      });

      return findUser(tx, schoolId, user.id);
    },

    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

// ==========================================
// 4. UPDATE USER
// ==========================================

export async function updateUser(
  schoolId: string,
  userId: string,
  data: UpdateUserInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await findUser(
        tx,
        schoolId,
        userId
      );

      await validateCampus(
        tx,
        schoolId,
        data.campus_id
      );

      const emailChanged =
        data.email !== undefined &&
        data.email !== existing.email;

      const updatedUser = await tx.users.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: userId,
          },
        },

        data: {
          username: data.username,
          full_name: data.full_name,
          email: data.email,
          phone: data.phone,
          campus_id: data.campus_id,
          updated_at: new Date(),

          ...(emailChanged && {
            email_verified_at: null,
          }),
        },

        select: userSelect,
      });

      if (
        emailChanged ||
        (
          data.username !== undefined &&
          data.username !== existing.username
        ) ||
        (
          data.campus_id !== undefined &&
          data.campus_id !== existing.campus_id
        )
      ) {
        await revokeUserSessions(
          tx,
          schoolId,
          userId
        );
      }

      if (emailChanged) {
        await tx.password_reset_tokens.updateMany({
          where: {
            school_id: schoolId,
            user_id: userId,
            used_at: null,
          },
          data: {
            used_at: new Date(),
          },
        });
      }

      return updatedUser;
    },

    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

// ==========================================
// 5. UPDATE ACCOUNT STATUS
// ==========================================

export async function updateUserStatus(
  schoolId: string,
  actorId: string,
  userId: string,
  status: UserStatus
) {
  if (actorId === userId && status === "inactive") {
    throw new UserError(
      400,
      "You cannot deactivate your own account"
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const existing = await findUser(
        tx,
        schoolId,
        userId
      );

      const isAdmin = existing.user_roles.some(
        (item) => item.roles.role_code === "admin"
      );

      if (
        status === "inactive" &&
        existing.status === "active" &&
        isAdmin
      ) {
        await ensureAnotherAdmin(
          tx,
          schoolId,
          userId
        );
      }

      if (existing.status === status) {
        return existing;
      }

      const user = await tx.users.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: userId,
          },
        },

        data: {
          status,
          updated_at: new Date(),
        },

        select: userSelect,
      });

      if (status === "inactive") {
        await revokeUserSessions(
          tx,
          schoolId,
          userId
        );

        await tx.password_reset_tokens.updateMany({
          where: {
            school_id: schoolId,
            user_id: userId,
            used_at: null,
          },
          data: {
            used_at: new Date(),
          },
        });
      }

      return user;
    },

    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

// ==========================================
// 6. UPDATE USER ROLES
// ==========================================

export async function updateUserRoles(
  schoolId: string,
  actorId: string,
  userId: string,
  roleIds: string[]
) {
  if (actorId === userId) {
    throw new UserError(
      400,
      "You cannot modify your own roles"
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const existing = await findUser(
        tx,
        schoolId,
        userId
      );

      const newRoles = await validateRoles(
        tx,
        schoolId,
        roleIds
      );

      const wasAdmin = existing.user_roles.some(
        (item) => item.roles.role_code === "admin"
      );

      const remainsAdmin = newRoles.some(
        (role) => role.role_code === "admin"
      );

      if (
        wasAdmin &&
        !remainsAdmin &&
        existing.status === "active"
      ) {
        await ensureAnotherAdmin(
          tx,
          schoolId,
          userId
        );
      }

      const existingRoleIds = existing.user_roles.map(
        (item) => item.roles.id
      );

      const rolesToAdd = roleIds.filter(
        (id) => !existingRoleIds.includes(id)
      );

      const rolesToRemove = existingRoleIds.filter(
        (id) => !roleIds.includes(id)
      );

      if (
        rolesToAdd.length === 0 &&
        rolesToRemove.length === 0
      ) {
        return existing;
      }

      if (rolesToRemove.length > 0) {
        await tx.user_roles.deleteMany({
          where: {
            school_id: schoolId,
            user_id: userId,

            role_id: {
              in: rolesToRemove,
            },
          },
        });
      }

      if (rolesToAdd.length > 0) {
        await tx.user_roles.createMany({
          data: rolesToAdd.map((roleId) => ({
            school_id: schoolId,
            user_id: userId,
            role_id: roleId,
          })),
        });
      }

      await tx.users.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: userId,
          },
        },
        data: {
          updated_at: new Date(),
        },
      });

      await revokeUserSessions(
        tx,
        schoolId,
        userId
      );

      return findUser(tx, schoolId, userId);
    },

    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

// ==========================================
// 7. RESET USER PASSWORD
// ==========================================

export async function resetUserPassword(
  schoolId: string,
  actorId: string,
  userId: string,
  password: string
) {
  if (actorId === userId) {
    throw new UserError(
      400,
      "Use the personal password change feature for your own account"
    );
  }

  const passwordHash = await hashPassword(password);

  return prisma.$transaction(
    async (tx) => {
      await findUser(tx, schoolId, userId);

      const now = new Date();

      await tx.users.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: userId,
          },
        },

        data: {
          password_hash: passwordHash,
          password_changed_at: now,
          updated_at: now,
        },
      });

      await revokeUserSessions(
        tx,
        schoolId,
        userId
      );

      await tx.password_reset_tokens.updateMany({
        where: {
          school_id: schoolId,
          user_id: userId,
          used_at: null,
        },

        data: {
          used_at: now,
        },
      });
    },

    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

// ==========================================
// 8. GET ALL ROLES
// ==========================================

export async function getRoles(schoolId: string) {
  return prisma.roles.findMany({
    where: {
      school_id: schoolId,
    },

    select: {
      id: true,
      role_code: true,
      role_name: true,
      description: true,
      is_system_role: true,
      created_at: true,
    },

    orderBy: {
      role_name: "asc",
    },
  });
}