import { Prisma } from "@prisma/client";

import { randomUUID } from "node:crypto";

import prisma from "../lib/prisma";

import { StudentError } from "./student.service";

import { notifyAudience, previewText } from "./notification.service";

import type {
  AnnouncementActor,
  AnnouncementPortal,
} from "./announcement.service";

import type {
  CreateNoticeInput,
  UpdateNoticeInput,
  AttachNoticeDocumentInput,
  NoticeQueryInput,
  NoticeFeedQueryInput,
} from "../validations/admin/notice.validation";

// ==========================================
// TYPES
// ==========================================

interface NoticeRecord {
  id: string;
  school_id: string;
  title: string;
  body: string;
  notice_type: string;
  target_audience: string;
  priority: string;
  status: string;
  reference_no: string | null;
  expires_at: Date | null;
}

type NoticeActor = AnnouncementActor;

export type NoticePortal = AnnouncementPortal;

const today = Prisma.sql`
  (
    CURRENT_TIMESTAMP
    AT TIME ZONE 'Asia/Kolkata'
  )::date
`;

// ==========================================
// ADMIN ACCESS
// ==========================================

function requireAdmin(actor: NoticeActor) {

  if (!actor.roles.includes("admin")) {

    throw new StudentError(
      403,
      "Only admin can manage notices and circulars"
    );
  }
}

// ==========================================
// VALIDATE EXPIRY
// ==========================================

function validateExpiry(
  expiresAt?: string | null
) {

  if (
    expiresAt &&
    new Date(expiresAt).getTime() <= Date.now()
  ) {

    throw new StudentError(
      400,
      "Expiry date must be in the future"
    );
  }
}

// ==========================================
// GENERATE REFERENCE NUMBER
// ==========================================

function generateReference(
  type: "notice" | "circular"
) {

  const prefix =
    type === "circular" ? "CIR" : "NTC";

  return `${prefix}-${
    randomUUID()
      .replace(/-/g, "")
      .toUpperCase()
  }`;
}

// ==========================================
// REQUIRE NOTICE
// ==========================================

async function requireNotice(
  tx: Prisma.TransactionClient,
  schoolId: string,
  noticeId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<
    NoticeRecord[]
  >(
    Prisma.sql`

      SELECT *

      FROM school_erp.notices

      WHERE school_id = ${schoolId}::uuid

      AND id = ${noticeId}::uuid

      ${
        lock
          ? Prisma.sql`FOR UPDATE`
          : Prisma.empty
      }

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Notice not found"
    );
  }

  return rows[0];
}

// ==========================================
// REQUIRE DRAFT
// ==========================================

function requireDraft(notice: NoticeRecord) {

  if (notice.status !== "draft") {

    throw new StudentError(
      409,
      "Only draft notices can be edited"
    );
  }
}

// ==========================================
// COMMON MANAGEMENT QUERY
// ==========================================

const managementQuery = Prisma.sql`

  SELECT

    n.*,

    u.full_name AS created_by_name,

    p.full_name AS published_by_name,

    ar.full_name AS archived_by_name,

    (

      SELECT COUNT(*)::integer

      FROM school_erp.notice_documents d

      WHERE d.school_id = n.school_id

      AND d.notice_id = n.id

    ) AS attachment_count,

    CASE

      WHEN n.status = 'published'

      AND n.expires_at IS NOT NULL

      AND n.expires_at <= CURRENT_TIMESTAMP

      THEN 'expired'

      ELSE n.status

    END AS display_status

  FROM school_erp.notices n

  LEFT JOIN school_erp.users u

    ON u.school_id = n.school_id

    AND u.id = n.created_by_user

  LEFT JOIN school_erp.users p

    ON p.school_id = n.school_id

    AND p.id = n.published_by_user_id

  LEFT JOIN school_erp.users ar

    ON ar.school_id = n.school_id

    AND ar.id = n.archived_by_user_id

`;

// ==========================================
// DOCUMENT METADATA
// ==========================================

async function getDocuments(
  tx: Prisma.TransactionClient,
  schoolId: string,
  noticeId: string
) {

  return tx.$queryRaw(
    Prisma.sql`

      SELECT

        d.id,

        d.title,

        d.file_asset_id,

        f.file_name,

        f.mime_type,

        f.file_size,

        d.created_at

      FROM school_erp.notice_documents d

      JOIN school_erp.file_assets f

        ON f.school_id = d.school_id

        AND f.id = d.file_asset_id

      WHERE d.school_id = ${schoolId}::uuid

      AND d.notice_id = ${noticeId}::uuid

      ORDER BY d.created_at, d.id

    `
  );
}

// ==========================================
// READ NOTICE DETAILS
// ==========================================

async function readNotice(
  tx: Prisma.TransactionClient,
  schoolId: string,
  noticeId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      ${managementQuery}

      WHERE n.school_id = ${schoolId}::uuid

      AND n.id = ${noticeId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Notice not found"
    );
  }

  return {

    ...rows[0],

    documents: await getDocuments(
      tx,
      schoolId,
      noticeId
    ),
  };
}

// ==========================================
// 1. CREATE NOTICE OR CIRCULAR
// ==========================================

export async function createNotice(
  actor: NoticeActor,
  data: CreateNoticeInput
) {

  requireAdmin(actor);

  validateExpiry(data.expires_at);

  const referenceNo =
    data.reference_no ??
    generateReference(data.notice_type);

  return prisma.$transaction(

    async (tx) => {

      const rows = await tx.$queryRaw<
        { id: string }[]
      >(
        Prisma.sql`

          INSERT INTO school_erp.notices (

            school_id,

            reference_no,

            title,

            body,

            notice_type,

            target_audience,

            priority,

            notice_date,

            expires_at,

            created_by_user,

            status
          )

          VALUES (

            ${actor.schoolId}::uuid,

            ${referenceNo},

            ${data.title},

            ${data.body},

            ${data.notice_type},

            ${data.target_audience},

            ${data.priority},

            ${today},

            ${data.expires_at ?? null}::timestamptz,

            ${actor.userId}::uuid,

            'draft'
          )

          ON CONFLICT DO NOTHING

          RETURNING id

        `
      );

      if (!rows[0]) {

        throw new StudentError(
          409,
          "Notice reference number already exists"
        );
      }

      return readNotice(
        tx,
        actor.schoolId,
        rows[0].id
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// COMMON LIST FILTERS
// ==========================================

function addListFilters(
  conditions: Prisma.Sql[],
  filters: NoticeFeedQueryInput
) {

  if (filters.notice_type) {

    conditions.push(
      Prisma.sql`
        n.notice_type =
          ${filters.notice_type}
      `
    );
  }

  if (filters.priority) {

    conditions.push(
      Prisma.sql`
        n.priority = ${filters.priority}
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (
          n.title ILIKE ${search}

          OR n.body ILIKE ${search}

          OR n.reference_no ILIKE ${search}
        )

      `
    );
  }
}

// ==========================================
// 2. GET ALL NOTICES
// ==========================================

export async function getNotices(
  actor: NoticeActor,
  filters: NoticeQueryInput
) {

  requireAdmin(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      n.school_id = ${actor.schoolId}::uuid
    `,
  ];

  addListFilters(
    conditions,
    filters
  );

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        n.status = ${filters.status}
      `
    );
  }

  if (filters.target_audience) {

    conditions.push(
      Prisma.sql`
        n.target_audience =
          ${filters.target_audience}
      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH notices AS (

      ${managementQuery}

      WHERE ${where}
    )

  `;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM notices

          ORDER BY created_at DESC, id

          LIMIT ${filters.limit}

          OFFSET ${
            (filters.page - 1) *
            filters.limit
          }

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          draft_count: number;
          published_count: number;
          expired_count: number;
          archived_count: number;
          circular_count: number;
          notice_count: number;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COUNT(*) FILTER (
              WHERE display_status = 'draft'
            )::integer AS draft_count,

            COUNT(*) FILTER (
              WHERE display_status = 'published'
            )::integer AS published_count,

            COUNT(*) FILTER (
              WHERE display_status = 'expired'
            )::integer AS expired_count,

            COUNT(*) FILTER (
              WHERE display_status = 'archived'
            )::integer AS archived_count,

            COUNT(*) FILTER (
              WHERE notice_type = 'circular'
            )::integer AS circular_count,

            COUNT(*) FILTER (
              WHERE notice_type = 'notice'
            )::integer AS notice_count

          FROM notices

        `
      );

      const summary = summaries[0]!;

      return {

        records,

        summary,

        pagination: {

          page: filters.page,

          limit: filters.limit,

          total: summary.total,

          totalPages: Math.ceil(
            summary.total / filters.limit
          ),
        },
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 3. GET NOTICE DETAILS
// ==========================================

export async function getNoticeById(
  actor: NoticeActor,
  noticeId: string
) {

  requireAdmin(actor);

  return prisma.$transaction(

    (tx) => readNotice(
      tx,
      actor.schoolId,
      noticeId
    ),

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 4. UPDATE DRAFT NOTICE
// ==========================================

export async function updateNotice(
  actor: NoticeActor,
  noticeId: string,
  data: UpdateNoticeInput
) {

  requireAdmin(actor);

  return prisma.$transaction(

    async (tx) => {

      const notice = await requireNotice(
        tx,
        actor.schoolId,
        noticeId,
        true
      );

      requireDraft(notice);

      const expiresAt =
        data.expires_at !== undefined

          ? data.expires_at

          : notice.expires_at
              ?.toISOString() ?? null;

      validateExpiry(expiresAt);

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.notices

          SET

            title =
              ${data.title ?? notice.title},

            body =
              ${data.body ?? notice.body},

            target_audience =
              ${
                data.target_audience ??
                notice.target_audience
              },

            priority =
              ${data.priority ?? notice.priority},

            expires_at =
              ${expiresAt}::timestamptz,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id =
            ${actor.schoolId}::uuid

          AND id = ${noticeId}::uuid

        `
      );

      return readNotice(
        tx,
        actor.schoolId,
        noticeId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 5. PUBLISH NOTICE
// ==========================================

export async function publishNotice(
  actor: NoticeActor,
  noticeId: string
) {

  requireAdmin(actor);

  return prisma.$transaction(

    async (tx) => {

      const notice = await requireNotice(
        tx,
        actor.schoolId,
        noticeId,
        true
      );

      requireDraft(notice);

      if (!notice.reference_no) {

        throw new StudentError(
          409,
          "Official reference number is required"
        );
      }

      validateExpiry(
        notice.expires_at?.toISOString()
      );

      const updated = await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.notices

          SET

            status = 'published',

            notice_date = ${today},

            published_at = CURRENT_TIMESTAMP,

            published_by_user_id =
              ${actor.userId}::uuid,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id =
            ${actor.schoolId}::uuid

          AND id = ${noticeId}::uuid

          AND status = 'draft'

          AND (

            expires_at IS NULL

            OR expires_at > CURRENT_TIMESTAMP
          )

        `
      );

      if (updated !== 1) {

        throw new StudentError(
          409,
          "Notice is no longer eligible for publication"
        );
      }

      // Bell notification for everyone the notice is meant for
      await notifyAudience(tx, {
        school_id: actor.schoolId,
        actor_user_id: actor.userId,
        title: `New notice: ${notice.title}`,
        body: previewText(notice.body),
        notification_type: "notice",
        reference_id: noticeId,
        target_audience: notice.target_audience,
      });

      return readNotice(
        tx,
        actor.schoolId,
        noticeId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. ARCHIVE NOTICE
// ==========================================

export async function archiveNotice(
  actor: NoticeActor,
  noticeId: string
) {

  requireAdmin(actor);

  return prisma.$transaction(

    async (tx) => {

      const notice = await requireNotice(
        tx,
        actor.schoolId,
        noticeId,
        true
      );

      if (notice.status === "archived") {

        throw new StudentError(
          409,
          "Notice is already archived"
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.notices

          SET

            status = 'archived',

            archived_at = CURRENT_TIMESTAMP,

            archived_by_user_id =
              ${actor.userId}::uuid,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id =
            ${actor.schoolId}::uuid

          AND id = ${noticeId}::uuid

        `
      );

      return readNotice(
        tx,
        actor.schoolId,
        noticeId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 7. ATTACH DOCUMENT
// ==========================================

export async function attachNoticeDocument(
  actor: NoticeActor,
  noticeId: string,
  data: AttachNoticeDocumentInput
) {

  requireAdmin(actor);

  return prisma.$transaction(

    async (tx) => {

      const notice = await requireNotice(
        tx,
        actor.schoolId,
        noticeId,
        true
      );

      requireDraft(notice);

      // Only files specifically categorized
      // for official school notices may be attached.

      const files = await tx.$queryRaw<
        { id: string }[]
      >(
        Prisma.sql`

          SELECT f.id

          FROM school_erp.file_assets f

          JOIN school_erp.file_categories c

            ON c.school_id = f.school_id

            AND c.id = f.category_id

          WHERE f.school_id =
            ${actor.schoolId}::uuid

          AND f.id =
            ${data.file_asset_id}::uuid

          AND f.uploaded_by_user_id =
            ${actor.userId}::uuid

          AND c.code = 'NOTICE_DOCUMENT'

          AND c.is_active = true

          AND f.mime_type IN (

            'application/pdf',

            'image/png',

            'image/jpeg'

          )

          AND f.file_size BETWEEN
            1 AND 10485760

        `
      );

      if (!files[0]) {

        throw new StudentError(
          400,
          "Eligible notice document not found"
        );
      }

      const counts = await tx.$queryRaw<
        { total: number }[]
      >(
        Prisma.sql`

          SELECT COUNT(*)::integer AS total

          FROM school_erp.notice_documents

          WHERE school_id =
            ${actor.schoolId}::uuid

          AND notice_id = ${noticeId}::uuid

        `
      );

      if ((counts[0]?.total ?? 0) >= 10) {

        throw new StudentError(
          400,
          "Maximum 10 attachments allowed"
        );
      }

      const inserted = await tx.$executeRaw(
        Prisma.sql`

          INSERT INTO school_erp.notice_documents (

            school_id,

            notice_id,

            file_asset_id,

            title,

            attached_by_user_id
          )

          VALUES (

            ${actor.schoolId}::uuid,

            ${noticeId}::uuid,

            ${data.file_asset_id}::uuid,

            ${data.title ?? null},

            ${actor.userId}::uuid
          )

          ON CONFLICT DO NOTHING

        `
      );

      if (inserted !== 1) {

        throw new StudentError(
          409,
          "Document is already attached"
        );
      }

      return readNotice(
        tx,
        actor.schoolId,
        noticeId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 8. REMOVE DOCUMENT LINK
// ==========================================

export async function removeNoticeDocument(
  actor: NoticeActor,
  noticeId: string,
  documentId: string
) {

  requireAdmin(actor);

  return prisma.$transaction(

    async (tx) => {

      const notice = await requireNotice(
        tx,
        actor.schoolId,
        noticeId,
        true
      );

      requireDraft(notice);

      const deleted = await tx.$executeRaw(
        Prisma.sql`

          DELETE FROM school_erp.notice_documents

          WHERE school_id =
            ${actor.schoolId}::uuid

          AND notice_id = ${noticeId}::uuid

          AND id = ${documentId}::uuid

        `
      );

      if (deleted !== 1) {

        throw new StudentError(
          404,
          "Notice document not found"
        );
      }

      // Original file asset is preserved.

      return readNotice(
        tx,
        actor.schoolId,
        noticeId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// RECIPIENT ACCESS CONDITIONS
// ==========================================

function getFeedConditions(
  actor: NoticeActor,
  portal: NoticePortal
) {

  if (!actor.roles.includes(portal)) {

    throw new StudentError(
      403,
      "Notice feed access denied"
    );
  }

  const audiences: string[] = [
    "all",
    portal,
  ];

  if (
    portal === "student" ||
    portal === "parent"
  ) {

    audiences.push("students_parents");
  }

  if (
    portal === "teacher" ||
    portal === "accountant" ||
    portal === "librarian"
  ) {

    audiences.push("staff");
  }

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      n.school_id = ${actor.schoolId}::uuid
    `,

    Prisma.sql`
      n.status = 'published'
    `,

    Prisma.sql`
      n.published_at <= CURRENT_TIMESTAMP
    `,

    Prisma.sql`

      (

        n.expires_at IS NULL

        OR n.expires_at > CURRENT_TIMESTAMP
      )

    `,

    Prisma.sql`

      n.target_audience IN (

        ${Prisma.join(audiences)}

      )

    `,
  ];

  if (portal === "student") {

    conditions.push(
      Prisma.sql`

        EXISTS (

          SELECT 1

          FROM school_erp.students st

          WHERE st.school_id = n.school_id

          AND st.user_id =
            ${actor.userId}::uuid

          AND st.status = 'active'
        )

      `
    );
  }

  if (portal === "parent") {

    conditions.push(
      Prisma.sql`

        EXISTS (

          SELECT 1

          FROM school_erp.parents_guardians pg

          JOIN school_erp.student_guardians sg

            ON sg.school_id = pg.school_id

            AND sg.guardian_id = pg.id

          JOIN school_erp.students st

            ON st.school_id = sg.school_id

            AND st.id = sg.student_id

          WHERE pg.school_id = n.school_id

          AND pg.user_id =
            ${actor.userId}::uuid

          AND st.status = 'active'
        )

      `
    );
  }

  if (portal === "teacher") {

    conditions.push(
      Prisma.sql`

        EXISTS (

          SELECT 1

          FROM school_erp.staff st

          WHERE st.school_id = n.school_id

          AND st.user_id =
            ${actor.userId}::uuid

          AND st.status = 'active'

          AND st.staff_type = 'teaching'
        )

      `
    );
  }

  return conditions;
}

// ==========================================
// RECIPIENT RESPONSE QUERY
// ==========================================

const feedQuery = Prisma.sql`

  SELECT

    n.id,

    n.reference_no,

    n.title,

    n.body,

    n.notice_type,

    n.target_audience,

    n.priority,

    n.notice_date,

    n.published_at,

    n.expires_at,

    u.full_name AS published_by_name,

    (

      SELECT COUNT(*)::integer

      FROM school_erp.notice_documents d

      WHERE d.school_id = n.school_id

      AND d.notice_id = n.id

    ) AS attachment_count

  FROM school_erp.notices n

  LEFT JOIN school_erp.users u

    ON u.school_id = n.school_id

    AND u.id = COALESCE(

      n.published_by_user_id,

      n.created_by_user
    )

`;

// ==========================================
// 9. GET PERSONAL NOTICE FEED
// ==========================================

export async function getMyNotices(
  actor: NoticeActor,
  portal: NoticePortal,
  filters: NoticeFeedQueryInput
) {

  const conditions =
    getFeedConditions(actor, portal);

  addListFilters(
    conditions,
    filters
  );

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH feed AS (

      ${feedQuery}

      WHERE ${where}
    )

  `;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM feed

          ORDER BY

            CASE priority

              WHEN 'urgent' THEN 0

              WHEN 'important' THEN 1

              ELSE 2

            END,

            published_at DESC,

            id

          LIMIT ${filters.limit}

          OFFSET ${
            (filters.page - 1) *
            filters.limit
          }

        `
      );

      const counts = await tx.$queryRaw<
        { total: number }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT COUNT(*)::integer AS total

          FROM feed

        `
      );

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
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 10. PERSONAL NOTICE DETAILS
// ==========================================

export async function getMyNoticeById(
  actor: NoticeActor,
  portal: NoticePortal,
  noticeId: string
) {

  const conditions =
    getFeedConditions(actor, portal);

  conditions.push(
    Prisma.sql`
      n.id = ${noticeId}::uuid
    `
  );

  return prisma.$transaction(

    async (tx) => {

      const rows = await tx.$queryRaw<
        Record<string, unknown>[]
      >(
        Prisma.sql`

          ${feedQuery}

          WHERE ${Prisma.join(
            conditions,
            " AND "
          )}

        `
      );

      if (!rows[0]) {

        throw new StudentError(
          404,
          "Notice not found"
        );
      }

      return {

        ...rows[0],

        documents: await getDocuments(
          tx,
          actor.schoolId,
          noticeId
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}