import { Prisma } from "@prisma/client";
import prisma from "../../../lib/prisma";
import { StudentError } from "../../../services/student.service";
import { requireActiveSuperAdmin } from "./auth.service";
import type { SuperAdminActor } from "./auth.service";
import type {
  CreateOrganizationInput,
  PlatformListQueryInput,
} from "../validations/super-admin.validation";
import { createPlatformAudit } from "../utils/platform-audit";
// 1. Create organization

export async function createOrganization(
  actor: SuperAdminActor,
  data: CreateOrganizationInput
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const rows = await tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      INSERT INTO school_erp.organizations (
        organization_code,
        name,
        status
      )

      VALUES (
        ${data.organization_code},
        ${data.name},
        'active'
      )

      ON CONFLICT DO NOTHING

      RETURNING id, organization_code, name, status
    `);

    if (!rows[0]) {
      throw new StudentError(
        409,
        "Organization code already exists"
      );
    }

    await createPlatformAudit(tx, actor, {
      action: "CREATE",
      module: "organizations",
      description: `Created organization ${data.organization_code}`,
    });

    return rows[0];

  }, {
    isolationLevel: "Serializable",
  });
}

// 2. Get organizations

export async function getOrganizations(
  actor: SuperAdminActor,
  filters: PlatformListQueryInput
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const records = await tx.$queryRaw(Prisma.sql`
      SELECT
        o.id,
        o.organization_code,
        o.name,
        o.status,
        o.created_at,

        COUNT(s.id)::integer AS total_schools,

        COUNT(s.id) FILTER (
          WHERE s.status = 'active'
        )::integer AS active_schools

      FROM school_erp.organizations o

      LEFT JOIN school_erp.schools s
        ON s.organization_id = o.id

      GROUP BY
        o.id,
        o.organization_code,
        o.name,
        o.status,
        o.created_at

      ORDER BY o.created_at DESC, o.id

      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      SELECT COUNT(*)::integer AS total

      FROM school_erp.organizations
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
