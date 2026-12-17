
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import {
  createNotification,
} from "./notification.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  SendMessageInput,
  MessageQueryInput,
  ConversationQueryInput,
  MessageContactQueryInput,
} from "../validations/common/message.validation";

interface UserRecord {
  id: string;
  full_name: string;
  roles: string[];
}

interface MessageRecord {
  id: string;
  sender_user_id: string;
  receiver_user_id: string | null;
  subject: string | null;
}

const supportedRoles = [
  "admin",
  "teacher",
  "student",
  "parent",
  "accountant",
  "librarian",
];

function requireAccess(actor: CommunicationActor) {
  if (!actor.roles.some(role => supportedRoles.includes(role))) {
    throw new StudentError(403, "Messaging access denied");
  }
}

async function requireActiveUser(
  tx: Prisma.TransactionClient,
  schoolId: string,
  userId: string
) {
  const rows = await tx.$queryRaw<UserRecord[]>(
    Prisma.sql`
      SELECT
        u.id,
        u.full_name,
        ARRAY(
          SELECT DISTINCT r.role_code::text
          FROM school_erp.user_roles ur
          JOIN school_erp.roles r
            ON r.school_id = ur.school_id
            AND r.id = ur.role_id
          WHERE ur.school_id = u.school_id
            AND ur.user_id = u.id
        ) AS roles
      FROM school_erp.users u
      WHERE u.school_id = ${schoolId}::uuid
        AND u.id = ${userId}::uuid
        AND u.status = 'active'
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Active user not found");
  }

  return rows[0];
}

function getContactCondition(actor: CommunicationActor) {
  const hasRole = (role: string) => Prisma.sql`
    EXISTS (
      SELECT 1
      FROM school_erp.user_roles ur
      JOIN school_erp.roles r
        ON r.school_id = ur.school_id
        AND r.id = ur.role_id
      WHERE ur.school_id = u.school_id
        AND ur.user_id = u.id
        AND r.role_code = ${role}
    )
  `;

  const rules: Prisma.Sql[] = [hasRole("admin")];

  if (actor.roles.includes("admin")) {
    return Prisma.sql`TRUE`;
  }

  if (
    actor.roles.includes("teacher") ||
    actor.roles.includes("accountant") ||
    actor.roles.includes("librarian")
  ) {
    rules.push(hasRole("teacher"));
    rules.push(hasRole("accountant"));
    rules.push(hasRole("librarian"));
  }

  // Class teacher -> assigned students and parents
  if (actor.roles.includes("teacher")) {
    rules.push(Prisma.sql`
      EXISTS (
        SELECT 1
        FROM school_erp.staff t
        JOIN school_erp.sections s
          ON s.school_id = t.school_id
          AND s.class_teacher_staff_id = t.id
        JOIN school_erp.classes c
          ON c.school_id = s.school_id
          AND c.id = s.class_id
        JOIN school_erp.student_enrollments e
          ON e.school_id = s.school_id
          AND e.section_id = s.id
          AND e.class_id = s.class_id
        JOIN school_erp.academic_years y
          ON y.school_id = e.school_id
          AND y.id = e.academic_year_id
        JOIN school_erp.students st
          ON st.school_id = e.school_id
          AND st.id = e.student_id
        WHERE t.school_id = u.school_id
          AND t.user_id = ${actor.userId}::uuid
          AND t.status = 'active'
          AND t.staff_type = 'teaching'
          AND c.status = 'active'
          AND s.status = 'active'
          AND (c.campus_id IS NULL OR c.campus_id = t.campus_id)
          AND e.status = 'active'
          AND y.is_current = true
          AND y.status <> 'completed'
          AND st.status = 'active'
          AND (
            (st.user_id = u.id AND ${hasRole("student")})
            OR (
              ${hasRole("parent")}
              AND EXISTS (
                SELECT 1
                FROM school_erp.student_guardians sg
                JOIN school_erp.parents_guardians pg
                  ON pg.school_id = sg.school_id
                  AND pg.id = sg.guardian_id
                WHERE sg.school_id = st.school_id
                  AND sg.student_id = st.id
                  AND pg.user_id = u.id
              )
            )
          )
      )
    `);
  }

  // Student -> assigned class teacher
  if (actor.roles.includes("student")) {
    rules.push(Prisma.sql`
      ${hasRole("teacher")} AND EXISTS (
        SELECT 1
        FROM school_erp.students st
        JOIN school_erp.student_enrollments e
          ON e.school_id = st.school_id
          AND e.student_id = st.id
        JOIN school_erp.academic_years y
          ON y.school_id = e.school_id
          AND y.id = e.academic_year_id
        JOIN school_erp.sections s
          ON s.school_id = e.school_id
          AND s.id = e.section_id
          AND s.class_id = e.class_id
        JOIN school_erp.classes c
          ON c.school_id = s.school_id
          AND c.id = s.class_id
        JOIN school_erp.staff t
          ON t.school_id = s.school_id
          AND t.id = s.class_teacher_staff_id
        WHERE st.school_id = u.school_id
          AND st.user_id = ${actor.userId}::uuid
          AND st.status = 'active'
          AND e.status = 'active'
          AND y.is_current = true
          AND y.status <> 'completed'
          AND s.status = 'active'
          AND c.status = 'active'
          AND (c.campus_id IS NULL OR c.campus_id = t.campus_id)
          AND t.user_id = u.id
          AND t.status = 'active'
          AND t.staff_type = 'teaching'
      )
    `);
  }

  // Parent -> child's assigned class teacher
  if (actor.roles.includes("parent")) {
    rules.push(Prisma.sql`
      ${hasRole("teacher")} AND EXISTS (
        SELECT 1
        FROM school_erp.parents_guardians pg
        JOIN school_erp.student_guardians sg
          ON sg.school_id = pg.school_id
          AND sg.guardian_id = pg.id
        JOIN school_erp.students st
          ON st.school_id = sg.school_id
          AND st.id = sg.student_id
        JOIN school_erp.student_enrollments e
          ON e.school_id = st.school_id
          AND e.student_id = st.id
        JOIN school_erp.academic_years y
          ON y.school_id = e.school_id
          AND y.id = e.academic_year_id
        JOIN school_erp.sections s
          ON s.school_id = e.school_id
          AND s.id = e.section_id
          AND s.class_id = e.class_id
        JOIN school_erp.classes c
          ON c.school_id = s.school_id
          AND c.id = s.class_id
        JOIN school_erp.staff t
          ON t.school_id = s.school_id
          AND t.id = s.class_teacher_staff_id
        WHERE pg.school_id = u.school_id
          AND pg.user_id = ${actor.userId}::uuid
          AND st.status = 'active'
          AND e.status = 'active'
          AND y.is_current = true
          AND y.status <> 'completed'
          AND s.status = 'active'
          AND c.status = 'active'
          AND (c.campus_id IS NULL OR c.campus_id = t.campus_id)
          AND t.user_id = u.id
          AND t.status = 'active'
          AND t.staff_type = 'teaching'
      )
    `);
  }

  return Prisma.sql`(${Prisma.join(
    rules.map(rule => Prisma.sql`(${rule})`),
    " OR "
  )})`;
}

async function requireContact(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor,
  receiverId: string
) {
  if (receiverId === actor.userId) {
    throw new StudentError(400, "Cannot send a message to yourself");
  }

  const receiver = await requireActiveUser(
    tx,
    actor.schoolId,
    receiverId
  );

  if (!receiver.roles.some(role => supportedRoles.includes(role))) {
    throw new StudentError(403, "Unsupported recipient role");
  }

  const rows = await tx.$queryRaw<{ id: string }[]>(
    Prisma.sql`
      SELECT u.id
      FROM school_erp.users u
      WHERE u.school_id = ${actor.schoolId}::uuid
        AND u.id = ${receiverId}::uuid
        AND u.status = 'active'
        AND ${getContactCondition(actor)}
    `
  );

  if (!rows[0]) {
    throw new StudentError(403, "You cannot message this recipient");
  }

  return receiver;
}

const messageQuery = Prisma.sql`
  SELECT
    m.id,
    m.sender_user_id,
    m.receiver_user_id,
    m.subject,
    m.body,
    m.is_read,
    m.read_at,
    m.reply_to_message_id,
    m.sent_at,
    sender.full_name AS sender_name,
    receiver.full_name AS receiver_name
  FROM school_erp.messages m
  JOIN school_erp.users sender
    ON sender.school_id = m.school_id
    AND sender.id = m.sender_user_id
  JOIN school_erp.users receiver
    ON receiver.school_id = m.school_id
    AND receiver.id = m.receiver_user_id
`;

async function requireMessage(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor,
  messageId: string
) {
  const rows = await tx.$queryRaw<MessageRecord[]>(
    Prisma.sql`
      SELECT *
      FROM school_erp.messages
      WHERE school_id = ${actor.schoolId}::uuid
        AND id = ${messageId}::uuid
        AND receiver_user_id IS NOT NULL
        AND (
          sender_user_id = ${actor.userId}::uuid
          OR receiver_user_id = ${actor.userId}::uuid
        )
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Message not found");
  }

  return rows[0];
}

export async function sendMessage(
  actor: CommunicationActor,
  data: SendMessageInput
) {
  requireAccess(actor);

  return prisma.$transaction(async tx => {
    const receiver = await requireContact(
      tx,
      actor,
      data.receiver_user_id
    );

    let subject = data.subject ?? null;

    if (data.reply_to_message_id) {
      const original = await requireMessage(
        tx,
        actor,
        data.reply_to_message_id
      );

      const otherUser =
        original.sender_user_id === actor.userId
          ? original.receiver_user_id
          : original.sender_user_id;

      if (otherUser !== receiver.id) {
        throw new StudentError(400, "Invalid reply recipient");
      }

      if (!subject && original.subject) {
        subject = original.subject.startsWith("Re:")
          ? original.subject
          : `Re: ${original.subject}`.slice(0, 200);
      }
    }

    const rows = await tx.$queryRaw<{ id: string }[]>(
      Prisma.sql`
        INSERT INTO school_erp.messages (
          school_id,
          sender_user_id,
          receiver_user_id,
          subject,
          body,
          reply_to_message_id,
          is_read
        )
        VALUES (
          ${actor.schoolId}::uuid,
          ${actor.userId}::uuid,
          ${receiver.id}::uuid,
          ${subject},
          ${data.body},
          ${data.reply_to_message_id ?? null}::uuid,
          false
        )
        RETURNING id
      `
    );

    const messageId = rows[0]!.id;

    await createNotification(tx, {
      school_id: actor.schoolId,
      user_id: receiver.id,
      title: "New message",
      body: "You have received a new message.",
      notification_type: "message",
      reference_id: messageId,
    });

    const messages = await tx.$queryRaw<unknown[]>(
      Prisma.sql`
        ${messageQuery}
        WHERE m.school_id = ${actor.schoolId}::uuid
          AND m.id = ${messageId}::uuid
      `
    );

    return messages[0];
  }, {
    isolationLevel: "Serializable",
  });
}

export async function getMessages(
  actor: CommunicationActor,
  filters: MessageQueryInput
) {
  requireAccess(actor);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`m.school_id = ${actor.schoolId}::uuid`,
    Prisma.sql`m.receiver_user_id IS NOT NULL`,
  ];

  conditions.push(
    filters.folder === "inbox"
      ? Prisma.sql`m.receiver_user_id = ${actor.userId}::uuid`
      : Prisma.sql`m.sender_user_id = ${actor.userId}::uuid`
  );

  if (filters.unread_only) {
    conditions.push(Prisma.sql`m.is_read = false`);
  }

  if (filters.search) {
    const search = `%${filters.search}%`;

    conditions.push(Prisma.sql`
      (
        m.subject ILIKE ${search}
        OR m.body ILIKE ${search}
        OR sender.full_name ILIKE ${search}
        OR receiver.full_name ILIKE ${search}
      )
    `);
  }

  const base = Prisma.sql`
    WITH messages AS (
      ${messageQuery}
      WHERE ${Prisma.join(conditions, " AND ")}
    )
  `;

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        ${base}
        SELECT *
        FROM messages
        ORDER BY sent_at DESC, id
        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<{ total: number }[]>(
      Prisma.sql`
        ${base}
        SELECT COUNT(*)::integer AS total
        FROM messages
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

export async function getMessageById(
  actor: CommunicationActor,
  messageId: string
) {
  requireAccess(actor);

  const rows = await prisma.$queryRaw<unknown[]>(
    Prisma.sql`
      ${messageQuery}
      WHERE m.school_id = ${actor.schoolId}::uuid
        AND m.id = ${messageId}::uuid
        AND (
          m.sender_user_id = ${actor.userId}::uuid
          OR m.receiver_user_id = ${actor.userId}::uuid
        )
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Message not found");
  }

  return rows[0];
}

export async function getUnreadMessageCount(
  actor: CommunicationActor
) {
  requireAccess(actor);

  const rows = await prisma.$queryRaw<{ unread_count: number }[]>(
    Prisma.sql`
      SELECT COUNT(*)::integer AS unread_count
      FROM school_erp.messages
      WHERE school_id = ${actor.schoolId}::uuid
        AND receiver_user_id = ${actor.userId}::uuid
        AND is_read = false
    `
  );

  return rows[0] ?? { unread_count: 0 };
}

export async function markMessageAsRead(
  actor: CommunicationActor,
  messageId: string
) {
  requireAccess(actor);

  return prisma.$transaction(async tx => {
    const rows = await tx.$queryRaw<unknown[]>(
      Prisma.sql`
        UPDATE school_erp.messages
        SET
          is_read = true,
          read_at = COALESCE(read_at, CURRENT_TIMESTAMP),
          updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid
          AND receiver_user_id = ${actor.userId}::uuid
          AND id = ${messageId}::uuid
        RETURNING *
      `
    );

    if (!rows[0]) {
      throw new StudentError(404, "Received message not found");
    }

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.notifications
        SET
          is_read = true,
          read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
        WHERE school_id = ${actor.schoolId}::uuid
          AND user_id = ${actor.userId}::uuid
          AND notification_type = 'message'
          AND reference_id = ${messageId}::uuid
      `
    );

    return rows[0];
  });
}

export async function markAllMessagesAsRead(
  actor: CommunicationActor
) {
  requireAccess(actor);

  return prisma.$transaction(async tx => {
    const updated = await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.messages
        SET
          is_read = true,
          read_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid
          AND receiver_user_id = ${actor.userId}::uuid
          AND is_read = false
      `
    );

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.notifications n
        SET
          is_read = true,
          read_at = CURRENT_TIMESTAMP
        WHERE n.school_id = ${actor.schoolId}::uuid
          AND n.user_id = ${actor.userId}::uuid
          AND n.notification_type = 'message'
          AND n.is_read = false
          AND EXISTS (
            SELECT 1
            FROM school_erp.messages m
            WHERE m.school_id = n.school_id
              AND m.id = n.reference_id
              AND m.receiver_user_id = n.user_id
              AND m.is_read = true
          )
      `
    );

    return { updated_count: updated };
  });
}

export async function getConversation(
  actor: CommunicationActor,
  otherUserId: string,
  filters: ConversationQueryInput
) {
  requireAccess(actor);

  const base = Prisma.sql`
    WITH conversation AS (
      ${messageQuery}
      WHERE m.school_id = ${actor.schoolId}::uuid
        AND (
          (
            m.sender_user_id = ${actor.userId}::uuid
            AND m.receiver_user_id = ${otherUserId}::uuid
          )
          OR
          (
            m.sender_user_id = ${otherUserId}::uuid
            AND m.receiver_user_id = ${actor.userId}::uuid
          )
        )
    )
  `;

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        ${base}
        SELECT *
        FROM conversation
        ORDER BY sent_at DESC, id
        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<{ total: number }[]>(
      Prisma.sql`
        ${base}
        SELECT COUNT(*)::integer AS total
        FROM conversation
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

// Students and parents of the teacher's class-teacher sections, and how many
// of them have an active login with the right role (only those can receive
// messages). Counts only.
async function getClassRecipientSummary(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor
) {
  const rows = await tx.$queryRaw<
    {
      class_teacher_sections: number;
      students: number;
      students_with_login: number;
      guardians: number;
      guardians_with_login: number;
    }[]
  >(Prisma.sql`
    WITH class_sections AS (
      SELECT s.id AS section_id, s.class_id
      FROM school_erp.staff t
      JOIN school_erp.sections s
        ON s.school_id = t.school_id
        AND s.class_teacher_staff_id = t.id
      JOIN school_erp.classes c
        ON c.school_id = s.school_id
        AND c.id = s.class_id
      WHERE t.school_id = ${actor.schoolId}::uuid
        AND t.user_id = ${actor.userId}::uuid
        AND t.status = 'active'
        AND t.staff_type = 'teaching'
        AND c.status = 'active'
        AND s.status = 'active'
        AND (c.campus_id IS NULL OR c.campus_id = t.campus_id)
    ),
    class_students AS (
      SELECT DISTINCT st.id AS student_id, st.user_id
      FROM class_sections cs
      JOIN school_erp.student_enrollments e
        ON e.school_id = ${actor.schoolId}::uuid
        AND e.section_id = cs.section_id
        AND e.class_id = cs.class_id
        AND e.status = 'active'
      JOIN school_erp.academic_years y
        ON y.school_id = e.school_id
        AND y.id = e.academic_year_id
        AND y.is_current = true
        AND y.status <> 'completed'
      JOIN school_erp.students st
        ON st.school_id = e.school_id
        AND st.id = e.student_id
        AND st.status = 'active'
    ),
    guardians AS (
      SELECT DISTINCT pg.id, pg.user_id
      FROM class_students cs
      JOIN school_erp.student_guardians sg
        ON sg.school_id = ${actor.schoolId}::uuid
        AND sg.student_id = cs.student_id
      JOIN school_erp.parents_guardians pg
        ON pg.school_id = sg.school_id
        AND pg.id = sg.guardian_id
    )
    SELECT
      (SELECT COUNT(*)::integer FROM class_sections) AS class_teacher_sections,
      (SELECT COUNT(*)::integer FROM class_students) AS students,
      (
        SELECT COUNT(*)::integer
        FROM class_students cs
        JOIN school_erp.users u
          ON u.school_id = ${actor.schoolId}::uuid
          AND u.id = cs.user_id
          AND u.status = 'active'
        WHERE EXISTS (
          SELECT 1
          FROM school_erp.user_roles ur
          JOIN school_erp.roles r
            ON r.school_id = ur.school_id
            AND r.id = ur.role_id
          WHERE ur.school_id = u.school_id
            AND ur.user_id = u.id
            AND r.role_code = 'student'
        )
      ) AS students_with_login,
      (SELECT COUNT(*)::integer FROM guardians) AS guardians,
      (
        SELECT COUNT(*)::integer
        FROM guardians g
        JOIN school_erp.users u
          ON u.school_id = ${actor.schoolId}::uuid
          AND u.id = g.user_id
          AND u.status = 'active'
        WHERE EXISTS (
          SELECT 1
          FROM school_erp.user_roles ur
          JOIN school_erp.roles r
            ON r.school_id = ur.school_id
            AND r.id = ur.role_id
          WHERE ur.school_id = u.school_id
            AND ur.user_id = u.id
            AND r.role_code = 'parent'
        )
      ) AS guardians_with_login
  `);

  return rows[0] ?? null;
}

export async function getMessageContacts(
  actor: CommunicationActor,
  filters: MessageContactQueryInput
) {
  requireAccess(actor);

  const search = filters.search
    ? `%${filters.search}%`
    : null;

  const base = Prisma.sql`
    FROM school_erp.users u
    WHERE u.school_id = ${actor.schoolId}::uuid
      AND u.id <> ${actor.userId}::uuid
      AND u.status = 'active'
      AND ${getContactCondition(actor)}
      AND EXISTS (
        SELECT 1
        FROM school_erp.user_roles ur
        JOIN school_erp.roles r
          ON r.school_id = ur.school_id
          AND r.id = ur.role_id
        WHERE ur.school_id = u.school_id
          AND ur.user_id = u.id
          AND r.role_code IN (${Prisma.join(supportedRoles)})
      )
      ${
        search
          ? Prisma.sql`AND u.full_name ILIKE ${search}`
          : Prisma.empty
      }
  `;

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        SELECT
          u.id,
          u.full_name,
          ARRAY(
            SELECT DISTINCT r.role_code::text
            FROM school_erp.user_roles ur
            JOIN school_erp.roles r
              ON r.school_id = ur.school_id
              AND r.id = ur.role_id
            WHERE ur.school_id = u.school_id
              AND ur.user_id = u.id
          ) AS roles
        ${base}
        ORDER BY u.full_name, u.id
        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<{ total: number }[]>(
      Prisma.sql`
        SELECT COUNT(*)::integer AS total
        ${base}
      `
    );

    const total = counts[0]?.total ?? 0;

    // Teachers only: why students / parents of their class may be missing.
    // Counts only (no names), for their own class-teacher sections in the
    // current year - the same scope the contact rule above uses.
    const recipientSummary = actor.roles.includes("teacher")
      ? await getClassRecipientSummary(tx, actor)
      : null;

    return {
      records,
      recipient_summary: recipientSummary,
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
