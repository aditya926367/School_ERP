import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import prisma from "../../../lib/prisma";
import { StudentError } from "../../../services/student.service";
import {
  requireActiveSuperAdmin,
} from "./auth.service";
import type {
  SuperAdminActor,
} from "./auth.service";
import {
  createPlatformAudit,
} from "../utils/platform-audit";
import type {
  CreateSchoolAdminInput,
  UpdateSchoolAdminInput,
  SchoolAdminQueryInput,
} from "../validations/school-admin.validation";
const adminSelect = {
  id: true,
  school_id: true,
  campus_id: true,
  full_name: true,
  username: true,
  email: true,
  phone: true,
  status: true,
  created_at: true,
  updated_at: true,
  last_login_at: true,
  password_changed_at: true,
  schools: {
    select: {
      id: true,
      name: true,
      school_code: true,
      status: true,
    },
  },
  campuses: {
    select: {
      id: true,
      name: true,
      campus_code: true,
    },
  },
} satisfies Prisma.usersSelect;
const adminFilter: Prisma.usersWhereInput = {
  user_roles: {
    some: {
      roles: {
        role_code: "admin",
      },
    },
  },
};
async function requireAdmin(
  tx: Prisma.TransactionClient,
  id: string
) {
  const admin = await tx.users.findFirst({
    where: {
      id,
      ...adminFilter,
    },
    select: adminSelect,
  });
  if (!admin) {
    throw new StudentError(
      404,
      "School administrator not found"
    );
  }
  return admin;
}
async function lockSchool(
  tx: Prisma.TransactionClient,
  schoolId: string
) {
  const rows = await tx.$queryRaw<
    { id: string; status: string }[]
  >(Prisma.sql`
    SELECT id, status
    FROM school_erp.schools
    WHERE id = ${schoolId}::uuid
    FOR UPDATE
  `);
  if (!rows[0]) {
    throw new StudentError(404, "School not found");
  }
  return rows[0];
}
async function validateCampus(
  tx: Prisma.TransactionClient,
  schoolId: string,
  campusId: string
) {
  const campus = await tx.campuses.findFirst({
    where: {
      id: campusId,
      school_id: schoolId,
    },
    select: { id: true },
  });
  if (!campus) {
    throw new StudentError(
      400,
      "Campus does not belong to this school"
    );
  }
  return campus.id;
}
async function revokeSessions(
  tx: Prisma.TransactionClient,
  schoolId: string,
  userId: string,
  reason: string
) {
  const result = await tx.user_sessions.updateMany({
    where: {
      school_id: schoolId,
      user_id: userId,
      revoked_at: null,
    },
    data: {
      revoked_at: new Date(),
      revocation_reason: reason,
    },
  });
  return result.count;
}
function handleConflict(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    throw new StudentError(
      409,
      "Username or email already exists in this school"
    );
  }
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  ) {
    throw new StudentError(
      409,
      "Concurrent update detected. Please retry."
    );
  }
  throw error;
}
// ==========================================
// 1. LIST SCHOOL ADMINS
// ==========================================
export async function getSchoolAdmins(
  actor: SuperAdminActor,
  filters: SchoolAdminQueryInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    const where: Prisma.usersWhereInput = {
      ...adminFilter,
    };
    if (filters.school_id) {
      where.school_id = filters.school_id;
    }
    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.search) {
      const search = filters.search;
      where.OR = [
        {
          full_name: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          username: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          email: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          schools: {
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
        },
        {
          schools: {
            school_code: {
              contains: search,
              mode: "insensitive",
            },
          },
        },
      ];
    }
    const records = await tx.users.findMany({
      where,
      select: adminSelect,
      orderBy: [
        { created_at: "desc" },
        { id: "asc" },
      ],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    });
    const total = await tx.users.count({ where });
    const summaryScope: Prisma.usersWhereInput = {
      ...adminFilter,
      ...(filters.school_id
        ? { school_id: filters.school_id }
        : {}),
    };
    const totalAdmins = await tx.users.count({
      where: summaryScope,
    });
    const activeAdmins = await tx.users.count({
      where: {
        ...summaryScope,
        status: "active",
      },
    });
    const inactiveAdmins = await tx.users.count({
      where: {
        ...summaryScope,
        status: "inactive",
      },
    });
    const assignedSchoolGroups = await tx.users.groupBy({
      by: ["school_id"],
      where: summaryScope,
    });
    const assignedSchools = assignedSchoolGroups.length;
    return {
      records,
      summary: {
        total_admins: totalAdmins,
        active_admins: activeAdmins,
        inactive_admins: inactiveAdmins,
        assigned_schools: assignedSchools,
      },
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  }, {
    isolationLevel: "RepeatableRead",
    timeout: 30000,
  });
}
// ==========================================
// 2. CREATE ADDITIONAL ADMINISTRATOR
// ==========================================
export async function createSchoolAdmin(
  actor: SuperAdminActor,
  data: CreateSchoolAdminInput
) {
  const passwordHash = await bcrypt.hash(
    data.password,
    12
  );
  try {
    return await prisma.$transaction(async tx => {
      await requireActiveSuperAdmin(tx, actor);
      const school = await lockSchool(tx, data.school_id);
      if (school.status !== "active") {
        throw new StudentError(
          409,
          "School is inactive"
        );
      }
      const role = await tx.roles.findFirst({
        where: {
          school_id: school.id,
          role_code: "admin",
        },
        select: { id: true },
      });
      if (!role) {
        throw new StudentError(
          409,
          "School administrator role is not configured"
        );
      }
      let campusId: string | null = null;
      if (data.campus_id) {
        campusId = await validateCampus(
          tx,
          school.id,
          data.campus_id
        );
      } else {
        const mainCampus = await tx.campuses.findFirst({
          where: {
            school_id: school.id,
            is_main: true,
          },
          orderBy: { id: "asc" },
          select: { id: true },
        });
        if (!mainCampus) {
          throw new StudentError(
            409,
            "Main campus is not configured"
          );
        }
        campusId = mainCampus.id;
      }
      const user = await tx.users.create({
        data: {
          school_id: school.id,
          campus_id: campusId,
          full_name: data.full_name,
          username: data.username,
          email: data.email,
          phone: data.phone ?? null,
          password_hash: passwordHash,
          password_changed_at: new Date(),
          status: "active",
        },
        select: { id: true },
      });
      await tx.user_roles.create({
        data: {
          school_id: school.id,
          user_id: user.id,
          role_id: role.id,
        },
      });
      await createPlatformAudit(tx, actor, {
        school_id: school.id,
        action: "CREATE",
        module: "school_admins",
        description:
          `Created school administrator ${data.username}`,
      });
      return requireAdmin(tx, user.id);
    }, {
      isolationLevel: "Serializable",
      timeout: 30000,
    });
  } catch (error) {
    handleConflict(error);
  }
}
// ==========================================
// 3. GET ADMINISTRATOR
// ==========================================
export async function getSchoolAdminById(
  actor: SuperAdminActor,
  id: string
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    return requireAdmin(tx, id);
  }, {
    isolationLevel: "RepeatableRead",
    timeout: 30000,
  });
}
// ==========================================
// 4. UPDATE ADMINISTRATOR
// ==========================================
export async function updateSchoolAdmin(
  actor: SuperAdminActor,
  id: string,
  data: UpdateSchoolAdminInput
) {
  try {
    return await prisma.$transaction(async tx => {
      await requireActiveSuperAdmin(tx, actor);
      const existing = await requireAdmin(tx, id);
      await lockSchool(tx, existing.school_id);
      if (data.campus_id) {
        await validateCampus(
          tx,
          existing.school_id,
          data.campus_id
        );
      }
      await tx.users.update({
        where: { id },
        data: {
          ...data,
          ...(data.email !== undefined &&
            data.email !== existing.email
            ? { email_verified_at: null }
            : {}),
          updated_at: new Date(),
        },
      });
      let revoked = 0;
      if (
        (data.username !== undefined &&
          data.username !== existing.username) ||
        (data.email !== undefined &&
          data.email !== existing.email) ||
        (data.campus_id !== undefined &&
          data.campus_id !== existing.campus_id)
      ) {
        revoked = await revokeSessions(
          tx,
          existing.school_id,
          id,
          "ADMIN_IDENTITY_CHANGED"
        );
      }
      await createPlatformAudit(tx, actor, {
        school_id: existing.school_id,
        action: "UPDATE",
        module: "school_admins",
        description:
          `Updated administrator ${existing.username}; revoked sessions: ${revoked}`,
      });
      return requireAdmin(tx, id);
    }, {
      isolationLevel: "Serializable",
      timeout: 30000,
    });
  } catch (error) {
    handleConflict(error);
  }
}
// ==========================================
// 5. ACTIVATE / DEACTIVATE
// ==========================================
export async function updateSchoolAdminStatus(
  actor: SuperAdminActor,
  id: string,
  status: "active" | "inactive"
) {
  try {
    return await prisma.$transaction(async tx => {
      await requireActiveSuperAdmin(tx, actor);
      const existing = await requireAdmin(tx, id);
      const school = await lockSchool(
        tx,
        existing.school_id
      );
      if (existing.status === status) {
        return {
          changed: false,
          administrator: existing,
          revoked_sessions: 0,
        };
      }
      // Administrator activation is independent of school access.
      // An inactive school still cannot authenticate its users.
      // This permits recovery of schools with no active administrator.
      if (
        status === "inactive" &&
        school.status === "active"
      ) {
        const remaining = await tx.users.count({
          where: {
            ...adminFilter,
            school_id: existing.school_id,
            id: {
              not: id,
            },
            status: "active",
          },
        });
        if (remaining === 0) {
          throw new StudentError(
            409,
            "Cannot deactivate the last active school administrator"
          );
        }
      }
      await tx.users.update({
        where: { id },
        data: {
          status,
          updated_at: new Date(),
        },
      });
      const revoked = status === "inactive"
        ? await revokeSessions(
            tx,
            existing.school_id,
            id,
            "ADMIN_DEACTIVATED"
          )
        : 0;
      await createPlatformAudit(tx, actor, {
        school_id: existing.school_id,
        action: status === "active"
          ? "ACTIVATE"
          : "DEACTIVATE",
        module: "school_admins",
        description:
          `Changed administrator ${existing.username} status to ${status}`,
      });
      return {
        changed: true,
        administrator: await requireAdmin(tx, id),
        revoked_sessions: revoked,
      };
    }, {
      isolationLevel: "Serializable",
      timeout: 30000,
    });
  } catch (error) {
    handleConflict(error);
  }
}
// ==========================================
// 6. RESET PASSWORD
// ==========================================
export async function resetSchoolAdminPassword(
  actor: SuperAdminActor,
  id: string,
  password: string
) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return await prisma.$transaction(async tx => {
      await requireActiveSuperAdmin(tx, actor);
      const existing = await requireAdmin(tx, id);
      await lockSchool(tx, existing.school_id);
      await tx.users.update({
        where: { id },
        data: {
          password_hash: passwordHash,
          password_changed_at: new Date(),
          updated_at: new Date(),
        },
      });
      const revoked = await revokeSessions(
        tx,
        existing.school_id,
        id,
        "PASSWORD_RESET"
      );
      await createPlatformAudit(tx, actor, {
        school_id: existing.school_id,
        action: "PASSWORD_RESET",
        module: "school_admins",
        description:
          `Reset password for administrator ${existing.username}`,
      });
      return {
        administrator_id: id,
        password_reset: true,
        revoked_sessions: revoked,
      };
    }, {
      isolationLevel: "Serializable",
      timeout: 30000,
    });
  } catch (error) {
    handleConflict(error);
  }
}
// ==========================================
// 7. REVOKE ALL USER SESSIONS
// ==========================================
export async function revokeSchoolAdminSessions(
  actor: SuperAdminActor,
  id: string
) {
  try {
    return await prisma.$transaction(async tx => {
      await requireActiveSuperAdmin(tx, actor);
      const existing = await requireAdmin(tx, id);
      await lockSchool(tx, existing.school_id);
      const revoked = await revokeSessions(
        tx,
        existing.school_id,
        id,
        "SUPER_ADMIN_REVOKED"
      );
      await createPlatformAudit(tx, actor, {
        school_id: existing.school_id,
        action: "REVOKE_SESSIONS",
        module: "school_admins",
        description:
          `Revoked ${revoked} sessions for administrator ${existing.username}`,
      });
      return {
        administrator_id: id,
        revoked_sessions: revoked,
      };
    }, {
      isolationLevel: "Serializable",
      timeout: 30000,
    });
  } catch (error) {
    handleConflict(error);
  }
}