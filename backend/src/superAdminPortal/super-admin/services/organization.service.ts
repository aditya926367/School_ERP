import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import prisma from "../../../lib/prisma";
import { StudentError } from
  "../../../services/student.service";
import { requireActiveSuperAdmin } from "./auth.service";
import type { SuperAdminActor } from "./auth.service";
import type {
  CreateOrganizationInput,
  UpdateOrganizationInput,
  OrganizationStatusInput,
  OrganizationQueryInput,
} from "../validations/super-admin.validation";
import { createPlatformAudit } from
  "../utils/platform-audit";
const organizationSelect = {
  id: true,
  organization_code: true,
  name: true,
  organization_type_id: true,
  contact_person: true,
  email: true,
  phone: true,
  address: true,
  city: true,
  state: true,
  postal_code: true,
  status: true,
  created_at: true,
  updated_at: true,
  organization_type: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  _count: {
    select: {
      schools: true,
    },
  },
} satisfies Prisma.organizationsSelect;
type OrganizationRecord =
  Prisma.organizationsGetPayload<{
    select: typeof organizationSelect;
  }>;
function formatOrganization(
  record: OrganizationRecord,
  activeSchools: number
) {
  const { _count, ...data } = record;
  return {
    ...data,
    total_schools: _count.schools,
    active_schools: activeSchools,
  };
}
async function validateOrganizationType(
  tx: Prisma.TransactionClient,
  id: string
) {
  const value = await tx.master_values.findFirst({
    where: {
      id,
      is_active: true,
      category: {
        code: "ORGANIZATION_TYPE",
        is_active: true,
      },
    },
    select: {
      id: true,
    },
  });
  if (!value) {
    throw new StudentError(
      400,
      "Invalid or inactive organization type"
    );
  }
}
async function readOrganization(
  tx: Prisma.TransactionClient,
  id: string
) {
  const record = await tx.organizations.findUnique({
    where: { id },
    select: organizationSelect,
  });
  if (!record) {
    throw new StudentError(
      404,
      "Organization not found"
    );
  }
  const activeSchools = await tx.schools.count({
    where: {
      organization_id: id,
      status: "active",
    },
  });
  return formatOrganization(
    record,
    activeSchools
  );
}
// ==========================================
// 1. CREATE ORGANIZATION
// ==========================================
export async function createOrganization(
  actor: SuperAdminActor,
  data: CreateOrganizationInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    await validateOrganizationType(
      tx,
      data.organization_type_id
    );
    const code =
      data.organization_code ??
      `ORG-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
    try {
      const organization =
        await tx.organizations.create({
          data: {
            ...data,
            organization_code: code,
            status: "active",
            created_by_super_admin_id: actor.id,
          },
          select: organizationSelect,
        });
      await createPlatformAudit(tx, actor, {
        action: "CREATE",
        module: "organizations",
        description:
          `Created organization ${code}`,
      });
      return formatOrganization(
        organization,
        0
      );
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new StudentError(
          409,
          "Organization code already exists"
        );
      }
      throw error;
    }
  }, {
    isolationLevel: "Serializable",
    timeout: 30000,
  });
}
// ==========================================
// 2. LIST ORGANIZATIONS
// ==========================================
export async function getOrganizations(
  actor: SuperAdminActor,
  filters: OrganizationQueryInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    const where: Prisma.organizationsWhereInput = {};
    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.search) {
      const search = filters.search;
      where.OR = [
        {
          organization_code: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          name: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          contact_person: {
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
          city: {
            contains: search,
            mode: "insensitive",
          },
        },
      ];
    }
    const records =
      await tx.organizations.findMany({
        where,
        select: organizationSelect,
        orderBy: [
          { created_at: "desc" },
          { id: "asc" },
        ],
        skip:
          (filters.page - 1) * filters.limit,
        take: filters.limit,
      });
    const total =
      await tx.organizations.count({ where });
    const ids = records.map(item => item.id);
    const activeCounts =
      await tx.schools.groupBy({
        by: ["organization_id"],
        where: {
          organization_id: {
            in: ids,
          },
          status: "active",
        },
        _count: {
          _all: true,
        },
      });
    const activeMap = new Map(
      activeCounts.map(item => [
        item.organization_id,
        item._count._all,
      ])
    );
    const totalOrganizations =
      await tx.organizations.count();
    const activeOrganizations =
      await tx.organizations.count({
        where: { status: "active" },
      });
    const inactiveOrganizations =
      await tx.organizations.count({
        where: { status: "inactive" },
      });
    const registeredSchools =
      await tx.schools.count({
        where: {
          organization_id: {
            not: null,
          },
        },
      });
    return {
      records: records.map(record =>
        formatOrganization(
          record,
          activeMap.get(record.id) ?? 0
        )
      ),
      summary: {
        total_organizations: totalOrganizations,
        active_organizations: activeOrganizations,
        inactive_organizations: inactiveOrganizations,
        registered_schools: registeredSchools,
      },
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(
          total / filters.limit
        ),
      },
    };
  }, {
    isolationLevel: "RepeatableRead",
    timeout: 30000,
  });
}
// ==========================================
// 3. GET ORGANIZATION BY ID
// ==========================================
export async function getOrganizationById(
  actor: SuperAdminActor,
  id: string
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    return readOrganization(tx, id);
  }, {
    isolationLevel: "RepeatableRead",
    timeout: 30000,
  });
}
// ==========================================
// 4. UPDATE ORGANIZATION
// ==========================================
export async function updateOrganization(
  actor: SuperAdminActor,
  id: string,
  data: UpdateOrganizationInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    const existing =
      await readOrganization(tx, id);
    if (data.organization_type_id) {
      await validateOrganizationType(
        tx,
        data.organization_type_id
      );
    }
    await tx.organizations.update({
      where: { id },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });
    await createPlatformAudit(tx, actor, {
      action: "UPDATE",
      module: "organizations",
      description:
        `Updated organization ${existing.organization_code}`,
    });
    return readOrganization(tx, id);
  }, {
    isolationLevel: "Serializable",
    timeout: 30000,
  });
}
// ==========================================
// 5. ACTIVATE / DEACTIVATE
// ==========================================
export async function updateOrganizationStatus(
  actor: SuperAdminActor,
  id: string,
  data: OrganizationStatusInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    const existing =
      await readOrganization(tx, id);
    if (existing.status === data.status) {
      return existing;
    }
    // Do not deactivate an organization
    // while it has active schools.
    if (
      data.status === "inactive" &&
      existing.active_schools > 0
    ) {
      throw new StudentError(
        409,
        "Deactivate the active schools before deactivating this organization"
      );
    }
    await tx.organizations.update({
      where: { id },
      data: {
        status: data.status,
        updated_at: new Date(),
      },
    });
    await createPlatformAudit(tx, actor, {
      action:
        data.status === "active"
          ? "ACTIVATE"
          : "DEACTIVATE",
      module: "organizations",
      description:
        `Changed organization ${existing.organization_code} status from ${existing.status} to ${data.status}`,
    });
    return readOrganization(tx, id);
  }, {
    isolationLevel: "Serializable",
    timeout: 30000,
  });
}