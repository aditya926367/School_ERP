export {
  getSuperAdminDashboard,
} from "../superAdminPortal/super-admin/services/dashboard.service";
export {
  createSchool,
  getSchools,
  getSchoolById,
  updateSchool,
  updateSchoolStatus,
} from "../superAdminPortal/super-admin/services/school.service";
export {
  createOrganization,
  getOrganizations,
} from "../superAdminPortal/super-admin/services/organization.service";

import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  requireActiveSuperAdmin,
} from "./super-admin-auth.service";

import type {
  SuperAdminActor,
} from "./super-admin-auth.service";

import type {
  PlatformListQueryInput,
} from "../validations/super-admin.validation";

// 9. Get platform audit logs

export async function getPlatformAuditLogs(
  actor: SuperAdminActor,
  filters: PlatformListQueryInput
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const records = await tx.$queryRaw(
      Prisma.sql`
        SELECT
          a.id,
          a.action,
          a.module,
          a.description,
          a.school_id,
          a.created_at,

          sa.full_name AS actor_name,

          s.name AS school_name

        FROM school_erp.super_admin_audit_logs a

        JOIN school_erp.super_admins sa
          ON sa.id = a.super_admin_id

        LEFT JOIN school_erp.schools s
          ON s.id = a.school_id

        ORDER BY a.created_at DESC, a.id

        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      SELECT COUNT(*)::integer AS total

      FROM school_erp.super_admin_audit_logs
    `);

    const total = counts[0]?.total ?? 0;

    return {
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
