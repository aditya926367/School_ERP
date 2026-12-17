
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import type {
  NotificationQueryInput,
  NotificationType,
} from "../validations/common/notification.validation";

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

// ==========================================
// AUDIENCE NOTIFICATIONS (announcements, notices)
// ==========================================
// One bell notification for every active user the published post is meant for,
// following the same audience rules as the announcement / notice feeds:
//   all              -> every staff role + students + parents
//   staff            -> teachers, accountants, librarians
//   students_parents -> students + parents
//   any role         -> that role
// A post scoped to a class / section / academic year reaches only the students
// enrolled there (current year) and their parents; staff never get those.

const STAFF_ROLES_BY_AUDIENCE: Record<string, string[]> = {
  all: ["admin", "teacher", "accountant", "librarian", "library"],
  staff: ["teacher", "accountant", "librarian", "library"],
  admin: ["admin"],
  teacher: ["teacher"],
  accountant: ["accountant"],
  // Library staff are stored as "librarian" (older data: "library")
  librarian: ["librarian", "library"],
};

interface AudienceNotificationInput {
  school_id: string;
  // The person publishing: never notified about their own post
  actor_user_id: string;
  title: string;
  body: string;
  notification_type: "announcement" | "notice";
  reference_id: string;
  target_audience: string;
  academic_year_id?: string | null;
  class_id?: string | null;
  section_id?: string | null;
}

export async function notifyAudience(
  tx: Prisma.TransactionClient,
  data: AudienceNotificationInput
) {
  const yearId = data.academic_year_id ?? null;
  const classId = data.class_id ?? null;
  const sectionId = data.section_id ?? null;
  const scoped = !!(yearId || classId || sectionId);

  const staffRoles = scoped ? [] : STAFF_ROLES_BY_AUDIENCE[data.target_audience] ?? [];
  const toStudents = ["all", "student", "students_parents"].includes(data.target_audience);
  const toParents = ["all", "parent", "students_parents"].includes(data.target_audience);

  // An active student, enrolled in the post's year / class / section when it has one
  const studentMatches = (student: Prisma.Sql) => scoped
    ? Prisma.sql`
        EXISTS (
          SELECT 1
          FROM school_erp.student_enrollments e
          JOIN school_erp.academic_years y
            ON y.school_id = e.school_id
            AND y.id = e.academic_year_id
          WHERE e.school_id = ${student}.school_id
            AND e.student_id = ${student}.id
            AND e.status = 'active'
            AND y.is_current = true
            AND (${yearId}::uuid IS NULL OR e.academic_year_id = ${yearId}::uuid)
            AND (${classId}::uuid IS NULL OR e.class_id = ${classId}::uuid)
            AND (${sectionId}::uuid IS NULL OR e.section_id = ${sectionId}::uuid)
        )
      `
    : Prisma.sql`TRUE`;

  const who: Prisma.Sql[] = [];

  if (staffRoles.length) {
    who.push(Prisma.sql`
      EXISTS (
        SELECT 1
        FROM school_erp.user_roles ur
        JOIN school_erp.roles r
          ON r.school_id = ur.school_id
          AND r.id = ur.role_id
        WHERE ur.school_id = u.school_id
          AND ur.user_id = u.id
          AND r.role_code IN (${Prisma.join(staffRoles)})
      )
    `);
  }

  if (toStudents) {
    who.push(Prisma.sql`
      EXISTS (
        SELECT 1
        FROM school_erp.students st
        WHERE st.school_id = u.school_id
          AND st.user_id = u.id
          AND st.status = 'active'
          AND ${studentMatches(Prisma.sql`st`)}
      )
    `);
  }

  if (toParents) {
    who.push(Prisma.sql`
      EXISTS (
        SELECT 1
        FROM school_erp.parents_guardians pg
        JOIN school_erp.student_guardians sg
          ON sg.school_id = pg.school_id
          AND sg.guardian_id = pg.id
        JOIN school_erp.students ch
          ON ch.school_id = sg.school_id
          AND ch.id = sg.student_id
        WHERE pg.school_id = u.school_id
          AND pg.user_id = u.id
          AND ch.status = 'active'
          AND ${studentMatches(Prisma.sql`ch`)}
      )
    `);
  }

  if (!who.length) return 0;

  return tx.$executeRaw(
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
        ${data.title.slice(0, 200)},
        ${data.body},
        ${data.notification_type},
        ${data.reference_id}::uuid
      FROM school_erp.users u
      WHERE u.school_id = ${data.school_id}::uuid
        AND u.status = 'active'
        AND u.id <> ${data.actor_user_id}::uuid
        AND (${Prisma.join(who, " OR ")})
      ON CONFLICT DO NOTHING
    `
  );
}

// Short preview of a post for the bell
export function previewText(text: string, max = 180) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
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

  // Bell: unread ones stay until read; read ones stay for the rest of the day they were read (IST), however old they are
  if (filters.bell) {
    conditions.push(Prisma.sql`
      (
        is_read = false
        OR read_at >= (date_trunc('day', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
      )
    `);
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

// Remove one of the signed-in user's own notifications
export async function deleteNotification(
  actor: CommunicationActor,
  notificationId: string
) {
  const deleted = await prisma.$executeRaw(
    Prisma.sql`
      DELETE FROM school_erp.notifications
      WHERE school_id = ${actor.schoolId}::uuid
        AND user_id = ${actor.userId}::uuid
        AND id = ${notificationId}::uuid
    `
  );

  if (!deleted) {
    throw new StudentError(404, "Notification not found");
  }

  return { id: notificationId };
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
