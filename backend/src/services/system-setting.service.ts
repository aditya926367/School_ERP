
import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { createAuditLog } from "./audit-log.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  UpdateSystemSettingsInput,
  SystemSettingSection,
  SettingsHistoryQueryInput,
} from "../validations/admin/system-setting.validation";

interface SettingsRecord {
  id: string;
  school_id: string;

  timezone: string;
  date_format: string;

  term_start: string | null;
  term_end: string | null;

  minimum_attendance_percentage: number;

  email_notifications: boolean;
  sms_notifications: boolean;
  whatsapp_notifications: boolean;
  in_app_notifications: boolean;

  admission_prefix: string;
  student_id_prefix: string;
  receipt_prefix: string;
  invoice_prefix: string;

  session_timeout_mins: number;
  require_strong_passwords: boolean;
  two_factor_for_admins: boolean;

  version: number;

  updated_by_user_id: string | null;
  updated_at: Date;
}

function requireAdmin(actor: CommunicationActor) {
  if (!actor.roles.includes("admin")) {
    throw new StudentError(
      403,
      "System settings access denied"
    );
  }
}

const settingFields = Prisma.sql`
  id,
  school_id,
  timezone,
  date_format,
  term_start::text AS term_start,
  term_end::text AS term_end,
  minimum_attendance_percentage::float8
    AS minimum_attendance_percentage,
  email_notifications,
  sms_notifications,
  whatsapp_notifications,
  in_app_notifications,
  admission_prefix,
  student_id_prefix,
  receipt_prefix,
  invoice_prefix,
  session_timeout_mins,
  require_strong_passwords,
  two_factor_for_admins,
  version,
  updated_by_user_id,
  updated_at
`;

// Ensure one settings record exists per school.

async function ensureSettings(
  tx: Prisma.TransactionClient,
  schoolId: string
) {
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO school_erp.system_settings (
      school_id
    )

    SELECT id

    FROM school_erp.schools

    WHERE id = ${schoolId}::uuid

    ON CONFLICT (school_id) DO NOTHING
  `);
}

async function requireSettings(
  tx: Prisma.TransactionClient,
  schoolId: string,
  lock = false
) {
  const rows = await tx.$queryRaw<
    SettingsRecord[]
  >(Prisma.sql`
    SELECT ${settingFields}

    FROM school_erp.system_settings

    WHERE school_id = ${schoolId}::uuid

    ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}
  `);

  if (!rows[0]) {
    throw new StudentError(
      404,
      "School system settings not found"
    );
  }

  return rows[0];
}

function formatSettings(settings: SettingsRecord) {
  return {
    id: settings.id,
    school_id: settings.school_id,
    version: settings.version,

    general: {
      timezone: settings.timezone,
      date_format: settings.date_format,
    },

    academic: {
      term_start: settings.term_start,
      term_end: settings.term_end,

      minimum_attendance_percentage:
        settings.minimum_attendance_percentage,
    },

    finance: {
      receipt_prefix: settings.receipt_prefix,
      invoice_prefix: settings.invoice_prefix,
    },

    student: {
      admission_prefix: settings.admission_prefix,
      student_id_prefix: settings.student_id_prefix,
    },

    communication: {
      email_notifications:
        settings.email_notifications,

      sms_notifications:
        settings.sms_notifications,

      whatsapp_notifications:
        settings.whatsapp_notifications,

      in_app_notifications:
        settings.in_app_notifications,
    },

    security: {
      session_timeout_mins:
        settings.session_timeout_mins,

      require_strong_passwords:
        settings.require_strong_passwords,

      two_factor_for_admins:
        settings.two_factor_for_admins,

      read_only: true,
      enforcement_status: "pending_verification",
    },

    integration_status: {
      timezone: "read_only",
      term_dates: "stored_preference",
      attendance_threshold: "integrated",
      number_prefixes: "stored_preference",
      notification_preferences: "stored_preference",
    },

    updated_at: settings.updated_at,

    updated_by_user_id:
      settings.updated_by_user_id,
  };
}

// 1. Get complete system settings

export async function getSystemSettings(
  actor: CommunicationActor
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    await ensureSettings(
      tx,
      actor.schoolId
    );

    const settings = await requireSettings(
      tx,
      actor.schoolId
    );

    return formatSettings(settings);
  }, {
    isolationLevel: "ReadCommitted",
  });
}

// 2. Get settings category

export async function getSystemSettingSection(
  actor: CommunicationActor,
  section: SystemSettingSection
) {
  const settings = await getSystemSettings(actor);

  return {
    section,
    version: settings.version,
    settings: settings[section],
    updated_at: settings.updated_at,
  };
}

// 3. Update system settings

export async function updateSystemSettings(
  actor: CommunicationActor,
  data: UpdateSystemSettingsInput
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    await ensureSettings(
      tx,
      actor.schoolId
    );

    const current = await requireSettings(
      tx,
      actor.schoolId,
      true
    );

    if (current.version !== data.expected_version) {
      throw new StudentError(
        409,
        "Settings have changed. Refresh and try again."
      );
    }

    const next = {
      date_format:
        data.date_format ??
        current.date_format,

      term_start:
        data.term_start !== undefined
          ? data.term_start
          : current.term_start,

      term_end:
        data.term_end !== undefined
          ? data.term_end
          : current.term_end,

      minimum_attendance_percentage:
        data.minimum_attendance_percentage ??
        current.minimum_attendance_percentage,

      admission_prefix:
        data.admission_prefix ??
        current.admission_prefix,

      student_id_prefix:
        data.student_id_prefix ??
        current.student_id_prefix,

      receipt_prefix:
        data.receipt_prefix ??
        current.receipt_prefix,

      invoice_prefix:
        data.invoice_prefix ??
        current.invoice_prefix,

      email_notifications:
        data.email_notifications ??
        current.email_notifications,

      sms_notifications:
        data.sms_notifications ??
        current.sms_notifications,

      whatsapp_notifications:
        data.whatsapp_notifications ??
        current.whatsapp_notifications,

      in_app_notifications:
        data.in_app_notifications ??
        current.in_app_notifications,
    };

    if (
      Boolean(next.term_start) !==
      Boolean(next.term_end)
    ) {
      throw new StudentError(
        400,
        "Both term start and end dates are required"
      );
    }

    if (
      next.term_start &&
      next.term_end &&
      next.term_start >= next.term_end
    ) {
      throw new StudentError(
        400,
        "Term end must be after term start"
      );
    }

    const oldValues: Record<string, unknown> = {};
    const newValues: Record<string, unknown> = {};

    const keys = Object.keys(next) as (
      keyof typeof next
    )[];

    for (const key of keys) {
      if (current[key] !== next[key]) {
        oldValues[key] = current[key];
        newValues[key] = next[key];
      }
    }

    if (!Object.keys(newValues).length) {
      return {
        changed: false,
        ...formatSettings(current),
      };
    }

    const updated = await tx.$queryRaw<
      SettingsRecord[]
    >(Prisma.sql`
      UPDATE school_erp.system_settings

      SET
        date_format =
          ${next.date_format},

        term_start =
          ${next.term_start}::date,

        term_end =
          ${next.term_end}::date,

        minimum_attendance_percentage =
          ${next.minimum_attendance_percentage}::numeric,

        admission_prefix =
          ${next.admission_prefix},

        student_id_prefix =
          ${next.student_id_prefix},

        receipt_prefix =
          ${next.receipt_prefix},

        invoice_prefix =
          ${next.invoice_prefix},

        email_notifications =
          ${next.email_notifications},

        sms_notifications =
          ${next.sms_notifications},

        whatsapp_notifications =
          ${next.whatsapp_notifications},

        in_app_notifications =
          ${next.in_app_notifications},

        updated_by_user_id =
          ${actor.userId}::uuid,

        version = version + 1,

        updated_at = CURRENT_TIMESTAMP

      WHERE school_id = ${actor.schoolId}::uuid
        AND version = ${data.expected_version}

      RETURNING ${settingFields}
    `);

    if (!updated[0]) {
      throw new StudentError(
        409,
        "Concurrent settings update detected"
      );
    }

    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: "system_settings",

      description:
        `Updated system settings: ${
          Object.keys(newValues).join(", ")
        }`,

      entity_type: "system_settings",
      entity_id: current.id,

      old_values: oldValues,
      new_values: newValues,

      status: "Success",
    });

    return {
      changed: true,
      ...formatSettings(updated[0]),
    };

  }, {
    isolationLevel: "Serializable",
  });
}

// 4. Get system settings change history

export async function getSettingsHistory(
  actor: CommunicationActor,
  filters: SettingsHistoryQueryInput
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(Prisma.sql`
      SELECT
        id,
        user_id,
        actor_name,
        role_name,
        action,
        description,
        old_values,
        new_values,
        created_at

      FROM school_erp.audit_logs

      WHERE school_id = ${actor.schoolId}::uuid
        AND module = 'system_settings'
        AND entity_type = 'system_settings'

      ORDER BY created_at DESC, id

      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      SELECT COUNT(*)::integer AS total

      FROM school_erp.audit_logs

      WHERE school_id = ${actor.schoolId}::uuid
        AND module = 'system_settings'
        AND entity_type = 'system_settings'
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

// Reusable attendance policy helper.

export async function getMinimumAttendancePercentage(
  schoolId: string,
  tx: Prisma.TransactionClient = prisma
) {
  const rows = await tx.$queryRaw<
    { threshold: number }[]
  >(Prisma.sql`
    SELECT
      minimum_attendance_percentage::float8
        AS threshold

    FROM school_erp.system_settings

    WHERE school_id = ${schoolId}::uuid
  `);

  return rows[0]?.threshold ?? 75;
}
