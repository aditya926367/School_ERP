import { Prisma } from "@prisma/client";
import prisma from "../../../lib/prisma";
import {
  requireActiveSuperAdmin,
} from "./auth.service";
import type {
  SuperAdminActor,
} from "./auth.service";
import type {
  AuditLogQueryInput,
} from "../validations/super-admin.validation";

// Escape % _ \ so search text is matched literally
function likePattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

// 9. Get platform audit logs (filtered, paginated)
export async function getPlatformAuditLogs(
  actor: SuperAdminActor,
  filters: AuditLogQueryInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const conditions: Prisma.Sql[] = [];

    if (filters.search) {
      const pattern = likePattern(filters.search);
      conditions.push(Prisma.sql`(
        a.description ILIKE ${pattern}
        OR a.action ILIKE ${pattern}
        OR a.module ILIKE ${pattern}
        OR sa.full_name ILIKE ${pattern}
        OR s.name ILIKE ${pattern}
      )`);
    }
    if (filters.module) {
      conditions.push(Prisma.sql`a.module = ${filters.module}`);
    }
    if (filters.action) {
      conditions.push(Prisma.sql`a.action = ${filters.action}`);
    }
    if (filters.from_date) {
      conditions.push(Prisma.sql`
        (a.created_at AT TIME ZONE 'Asia/Kolkata')::date >= ${filters.from_date}::date
      `);
    }
    if (filters.to_date) {
      conditions.push(Prisma.sql`
        (a.created_at AT TIME ZONE 'Asia/Kolkata')::date <= ${filters.to_date}::date
      `);
    }

    const where = conditions.length
      ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
      : Prisma.empty;

    const records = await tx.$queryRaw(Prisma.sql`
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
      ${where}
      ORDER BY a.created_at DESC, a.id
      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const counts = await tx.$queryRaw<{ total: number }[]>(Prisma.sql`
      SELECT COUNT(*)::integer AS total
      FROM school_erp.super_admin_audit_logs a
      JOIN school_erp.super_admins sa
        ON sa.id = a.super_admin_id
      LEFT JOIN school_erp.schools s
        ON s.id = a.school_id
      ${where}
    `);

    // Unfiltered summary for the cards
    const summaryRows = await tx.$queryRaw<{
      total_activities: number;
      activities_today: number;
      activities_last_7_days: number;
      modules: number;
    }[]>(Prisma.sql`
      WITH today AS (
        SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date AS d
      )
      SELECT
        COUNT(*)::integer AS total_activities,
        COUNT(*) FILTER (
          WHERE (a.created_at AT TIME ZONE 'Asia/Kolkata')::date = (SELECT d FROM today)
        )::integer AS activities_today,
        COUNT(*) FILTER (
          WHERE (a.created_at AT TIME ZONE 'Asia/Kolkata')::date > (SELECT d FROM today) - 7
        )::integer AS activities_last_7_days,
        COUNT(DISTINCT a.module)::integer AS modules
      FROM school_erp.super_admin_audit_logs a
    `);

    // Dropdown values
    const moduleRows = await tx.$queryRaw<{ value: string }[]>(Prisma.sql`
      SELECT DISTINCT module AS value
      FROM school_erp.super_admin_audit_logs
      WHERE module IS NOT NULL
      ORDER BY 1
    `);
    const actionRows = await tx.$queryRaw<{ value: string }[]>(Prisma.sql`
      SELECT DISTINCT action AS value
      FROM school_erp.super_admin_audit_logs
      WHERE action IS NOT NULL
      ORDER BY 1
    `);

    const total = counts[0]?.total ?? 0;

    return {
      records,
      summary: summaryRows[0] ?? {
        total_activities: 0,
        activities_today: 0,
        activities_last_7_days: 0,
        modules: 0,
      },
      filter_options: {
        modules: moduleRows.map(row => row.value),
        actions: actionRows.map(row => row.value),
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
  });
}
