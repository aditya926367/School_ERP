
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import type {
  NotificationQueryInput,
  NotificationType,
} from "../validations/notification.validation";

export interface CommunicationActor {
  schoolId: string;
  userId: string;
  roles: string[];
}

interface CreateNotificationInput {
  school_id: string;
  user_id: string;
  title: string;
  body: string;
  notification_type: NotificationType;
  reference_id?: string | null;
}

export async function createNotification(
  tx: Prisma.TransactionClient,
  data: CreateNotificationInput
) {
  const rows = await tx.$queryRaw(
    Prisma.sql`
      INSERT INTO school_erp.notifications (
        school_id,
        user_id,
        title,
        body,
        notification_type,
        reference_id
      )
      SELECT
        u.school_id,
        u.id,
        ${data.title},
        ${data.body},
        ${data.notification_type},
        ${data.reference_id ?? null}::uuid
      FROM school_erp.users u
      WHERE u.school_id = ${data.school_id}::uuid
        AND u.id = ${data.user_id}::uuid
        AND u.status = 'active'
      ON CONFLICT DO NOTHING
      RETURNING id
    `
  );

  return rows;
}

export async function getNotifications(
  actor: CommunicationActor,
  filters: NotificationQueryInput
) {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`NOT (is_read AND notification_type = 'message' AND title = 'Fee reminder')`,
    Prisma.sql`school_id = ${actor.schoolId}::uuid`,
    Prisma.sql`user_id = ${actor.userId}::uuid`,
  ];

  if (filters.notification_type) {
    conditions.push(
      Prisma.sql`
        notification_type = ${filters.notification_type}
      `
    );
  }

  if (filters.unread_only) {
    conditions.push(Prisma.sql`is_read = false`);
  }

  const where = Prisma.join(conditions, " AND ");

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        SELECT *
        FROM school_erp.notifications
        WHERE ${where}
        ORDER BY created_at DESC, id
        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<{ total: number }[]>(
      Prisma.sql`
        SELECT COUNT(*)::integer AS total
        FROM school_erp.notifications
        WHERE ${where}
      `
    );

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

export async function getNotificationById(
  actor: CommunicationActor,
  notificationId: string
) {
  const rows = await prisma.$queryRaw<unknown[]>(
    Prisma.sql`
      SELECT *
      FROM school_erp.notifications
      WHERE school_id = ${actor.schoolId}::uuid
        AND user_id = ${actor.userId}::uuid
        AND id = ${notificationId}::uuid
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Notification not found");
  }

  return rows[0];
}

export async function getUnreadNotificationCount(
  actor: CommunicationActor
) {
  const rows = await prisma.$queryRaw<{ unread_count: number }[]>(
    Prisma.sql`
      SELECT COUNT(*)::integer AS unread_count
      FROM school_erp.notifications
      WHERE school_id = ${actor.schoolId}::uuid
        AND user_id = ${actor.userId}::uuid
        AND is_read = false
    `
  );

  return rows[0] ?? { unread_count: 0 };
}

export async function markNotificationAsRead(
  actor: CommunicationActor,
  notificationId: string
) {
  const rows = await prisma.$queryRaw<unknown[]>(
    Prisma.sql`
      UPDATE school_erp.notifications
      SET
        is_read = true,
        read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
      WHERE school_id = ${actor.schoolId}::uuid
        AND user_id = ${actor.userId}::uuid
        AND id = ${notificationId}::uuid
      RETURNING *
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Notification not found");
  }

  return rows[0];
}

export async function markAllNotificationsAsRead(
  actor: CommunicationActor
) {
  const updated = await prisma.$executeRaw(
    Prisma.sql`
      UPDATE school_erp.notifications
      SET
        is_read = true,
        read_at = CURRENT_TIMESTAMP
      WHERE school_id = ${actor.schoolId}::uuid
        AND user_id = ${actor.userId}::uuid
        AND is_read = false
    `
  );

  return { updated_count: updated };
}
