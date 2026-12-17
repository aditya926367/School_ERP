
import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  AuditLogQueryInput,
  AuditSummaryQueryInput,
} from "../validations/admin/audit-log.validation";

interface AuditLogInput {
  action: string;
  module: string;
  description: string;
  status?: "Success" | "Failed";

  entity_type?: string | null;
  entity_id?: string | null;

  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;

  ip_address?: string | null;
  request_id?: string | null;
}

function requireAdmin(actor: CommunicationActor) {
  if (!actor.roles.includes("admin")) {
    throw new StudentError(
      403,
      "Audit log access denied"
    );
  }
}

// Prevent sensitive credentials from entering audit logs.

const sensitiveKeyPattern =
  /password|secret|token|authorization|cookie|credential|otp|api.?key|private.?key|bank.?account|aadhaar|aadhar|cvv|card.?number|refresh|access.?key/i;

function sanitizeAuditValue(
  value: unknown,
  depth = 0
): unknown {
  if (depth > 8) {
    return "[TRUNCATED]";
  }

  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Prisma.Decimal) {
    return value.toString();
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (typeof value === "string") {
    return value.slice(0, 500);
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, 100)
      .map(item => sanitizeAuditValue(item, depth + 1));
  }

  if (typeof value === "object") {
    const result: Record<string, unknown> =
      Object.create(null);

    for (const [key, item] of Object.entries(value).slice(0, 100)) {
      result[key] = sensitiveKeyPattern.test(key)
        ? "[REDACTED]"
        : sanitizeAuditValue(item, depth + 1);
    }

    return result;
  }

  return String(value).slice(0, 500);
}

function toAuditJson(
  value?: Record<string, unknown> | null
) {
  if (!value) {
    return null;
  }

  const json = JSON.stringify(
    sanitizeAuditValue(value)
  );

  if (Buffer.byteLength(json, "utf8") > 32768) {
    return JSON.stringify({
      truncated: true,
    });
  }

  return json;
}

// Reusable internal audit logging helper.
// Use the same transaction as the business operation.

export async function createAuditLog(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor,
  data: AuditLogInput
) {
  const oldValues = toAuditJson(data.old_values);
  const newValues = toAuditJson(data.new_values);

  const rows = await tx.$queryRaw<
    { id: string }[]
  >(Prisma.sql`
    INSERT INTO school_erp.audit_logs (
      school_id,
      user_id,
      actor_name,
      role_name,
      action,
      module,
      description,
      ip_address,
      status,
      entity_type,
      entity_id,
      old_values,
      new_values,
      request_id
    )

    SELECT
      u.school_id,
      u.id,
      u.full_name,
      ${actor.roles.join(", ").slice(0, 80)},
      ${data.action.slice(0, 30)},
      ${data.module.slice(0, 100)},
      ${data.description.slice(0, 2000)},
      ${data.ip_address?.slice(0, 64) ?? null},
      ${data.status ?? "Success"},
      ${data.entity_type?.slice(0, 100) ?? null},
      ${data.entity_id ?? null}::uuid,
      ${oldValues}::jsonb,
      ${newValues}::jsonb,
      ${data.request_id?.slice(0, 100) ?? null}

    FROM school_erp.users u

    WHERE u.school_id = ${actor.schoolId}::uuid
      AND u.id = ${actor.userId}::uuid

    RETURNING id
  `);

  if (!rows[0]) {
    throw new StudentError(
      409,
      "Audit actor could not be identified"
    );
  }

  return rows[0];
}

function dateConditions(
  filters: AuditSummaryQueryInput
) {
  const conditions: Prisma.Sql[] = [];

  if (filters.from_date) {
    conditions.push(Prisma.sql`
      (
        a.created_at AT TIME ZONE 'Asia/Kolkata'
      )::date >= ${filters.from_date}::date
    `);
  }

  if (filters.to_date) {
    conditions.push(Prisma.sql`
      (
        a.created_at AT TIME ZONE 'Asia/Kolkata'
      )::date <= ${filters.to_date}::date
    `);
  }

  return conditions;
}

const auditListFields = Prisma.sql`
  a.id,
  a.user_id,
  a.actor_name,
  a.role_name,
  a.action,
  a.module,
  a.description,
  a.status,
  a.entity_type,
  a.entity_id,
  a.request_id,
  a.created_at
`;

// 1. Get audit logs

export async function getAuditLogs(
  actor: CommunicationActor,
  filters: AuditLogQueryInput
) {
  requireAdmin(actor);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`a.school_id = ${actor.schoolId}::uuid`,
    ...dateConditions(filters),
  ];

  if (filters.user_id) {
    conditions.push(Prisma.sql`
      a.user_id = ${filters.user_id}::uuid
    `);
  }

  if (filters.module) {
    conditions.push(Prisma.sql`
      LOWER(a.module) = LOWER(${filters.module})
    `);
  }

  if (filters.action) {
    conditions.push(Prisma.sql`
      LOWER(a.action) = LOWER(${filters.action})
    `);
  }

  if (filters.status) {
    conditions.push(Prisma.sql`
      LOWER(a.status) = LOWER(${filters.status})
    `);
  }

  if (filters.entity_type) {
    conditions.push(Prisma.sql`
      a.entity_type = ${filters.entity_type}
    `);
  }

  if (filters.entity_id) {
    conditions.push(Prisma.sql`
      a.entity_id = ${filters.entity_id}::uuid
    `);
  }

  if (filters.search) {
    const search = `%${filters.search}%`;

    conditions.push(Prisma.sql`
      (
        a.actor_name ILIKE ${search}
        OR a.module ILIKE ${search}
        OR a.action ILIKE ${search}
        OR a.description ILIKE ${search}
      )
    `);
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(Prisma.sql`
      SELECT ${auditListFields}

      FROM school_erp.audit_logs a

      WHERE ${where}

      ORDER BY a.created_at DESC, a.id

      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      SELECT COUNT(*)::integer AS total

      FROM school_erp.audit_logs a

      WHERE ${where}
    `);

    const total = counts[0]?.total ?? 0;

    return {
      records,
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
  });
}

// 2. Get audit details

export async function getAuditLogById(
  actor: CommunicationActor,
  logId: string
) {
  requireAdmin(actor);

  const rows = await prisma.$queryRaw<
    Record<string, unknown>[]
  >(Prisma.sql`
    SELECT
      ${auditListFields},
      a.ip_address,
      a.old_values,
      a.new_values

    FROM school_erp.audit_logs a

    WHERE a.school_id = ${actor.schoolId}::uuid
      AND a.id = ${logId}::uuid
  `);

  if (!rows[0]) {
    throw new StudentError(404, "Audit log not found");
  }

  return {
    ...rows[0],
    old_values: sanitizeAuditValue(rows[0].old_values),
    new_values: sanitizeAuditValue(rows[0].new_values),
  };
}

// 3. Audit summary

export async function getAuditSummary(
  actor: CommunicationActor,
  filters: AuditSummaryQueryInput
) {
  requireAdmin(actor);

  const where = Prisma.join([
    Prisma.sql`a.school_id = ${actor.schoolId}::uuid`,
    ...dateConditions(filters),
  ], " AND ");

  return prisma.$transaction(async tx => {
   const summary = await tx.$queryRaw<
  {
    total_activities: number;
    successful_activities: number;
    failed_activities: number;
    active_actors: number;
    active_modules: number;
  }[]
>(Prisma.sql`
      SELECT
        COUNT(*)::integer AS total_activities,

        COUNT(*) FILTER (
          WHERE LOWER(a.status) = 'success'
        )::integer AS successful_activities,

        COUNT(*) FILTER (
          WHERE LOWER(a.status) = 'failed'
        )::integer AS failed_activities,

        COUNT(DISTINCT a.user_id)::integer
          AS active_actors,

        COUNT(DISTINCT a.module)::integer
          AS active_modules

      FROM school_erp.audit_logs a

      WHERE ${where}
    `);

    const moduleWise = await tx.$queryRaw(Prisma.sql`
      SELECT
        a.module,

        COUNT(*)::integer AS activity_count,

        COUNT(*) FILTER (
          WHERE LOWER(a.status) = 'failed'
        )::integer AS failed_count

      FROM school_erp.audit_logs a

      WHERE ${where}

      GROUP BY a.module

      ORDER BY activity_count DESC, a.module
    `);

    const actionWise = await tx.$queryRaw(Prisma.sql`
      SELECT
        a.action,
        COUNT(*)::integer AS activity_count

      FROM school_erp.audit_logs a

      WHERE ${where}

      GROUP BY a.action

      ORDER BY activity_count DESC, a.action
    `);

    const dailyActivity = await tx.$queryRaw(Prisma.sql`
      SELECT
        (
          a.created_at AT TIME ZONE 'Asia/Kolkata'
        )::date AS activity_date,

        COUNT(*)::integer AS total,

        COUNT(*) FILTER (
          WHERE LOWER(a.status) = 'success'
        )::integer AS successful,

        COUNT(*) FILTER (
          WHERE LOWER(a.status) = 'failed'
        )::integer AS failed

      FROM school_erp.audit_logs a

      WHERE ${where}

      GROUP BY 1
      ORDER BY 1 DESC
      LIMIT 366
    `);

    return {
      summary: summary[0],
      module_wise: moduleWise,
      action_wise: actionWise,
      daily_activity: dailyActivity,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 4. Get audit filter options

export async function getAuditFilters(
  actor: CommunicationActor
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const modules = await tx.$queryRaw(Prisma.sql`
      SELECT DISTINCT module

      FROM school_erp.audit_logs

      WHERE school_id = ${actor.schoolId}::uuid

      ORDER BY module
    `);

    const actions = await tx.$queryRaw(Prisma.sql`
      SELECT DISTINCT action

      FROM school_erp.audit_logs

      WHERE school_id = ${actor.schoolId}::uuid

      ORDER BY action
    `);

    const statuses = await tx.$queryRaw(Prisma.sql`
      SELECT DISTINCT status

      FROM school_erp.audit_logs

      WHERE school_id = ${actor.schoolId}::uuid

      ORDER BY status
    `);

    return {
      modules,
      actions,
      statuses,
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}
