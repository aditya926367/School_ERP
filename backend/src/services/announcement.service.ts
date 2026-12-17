import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import { notifyAudience, previewText } from "./notification.service";

import type {
  CreateAnnouncementInput,
  UpdateAnnouncementInput,
  AnnouncementQueryInput,
  AnnouncementFeedQueryInput,
} from "../validations/common/announcement.validation";

// ==========================================
// TYPES
// ==========================================

export interface AnnouncementActor {

  schoolId: string;

  userId: string;

  roles: string[];
}

export type AnnouncementPortal =
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "accountant"
  | "librarian";

interface AnnouncementRecord {

  id: string;

  school_id: string;

  title: string;

  content: string;

  target_audience: string;

  priority: string;

  academic_year_id: string | null;

  class_id: string | null;

  section_id: string | null;

  status: string;

  created_by_user: string | null;

  expires_at: Date | null;
}

interface AnnouncementTarget {

  target_audience: string;

  academic_year_id?: string | null;

  class_id?: string | null;

  section_id?: string | null;

  expires_at?: string | null;
}

// ==========================================
// MANAGEMENT ACCESS
// ==========================================

function requireManagementAccess(
  actor: AnnouncementActor
) {

  if (

    !actor.roles.includes("admin") &&

    !actor.roles.includes("teacher")

  ) {

    throw new StudentError(
      403,
      "Announcement management access denied"
    );
  }
}

// ==========================================
// REQUIRE ANNOUNCEMENT
// ==========================================

async function requireAnnouncement(
  tx: Prisma.TransactionClient,
  schoolId: string,
  announcementId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<
    AnnouncementRecord[]
  >(
    Prisma.sql`

      SELECT *

      FROM school_erp.announcements

      WHERE school_id = ${schoolId}::uuid

      AND id = ${announcementId}::uuid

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
      "Announcement not found"
    );
  }

  return rows[0];
}

// ==========================================
// VALIDATE ANNOUNCEMENT OWNERSHIP
// ==========================================

function requireAnnouncementOwner(
  actor: AnnouncementActor,
  announcement: AnnouncementRecord
) {

  requireManagementAccess(actor);

  if (
    actor.roles.includes("admin")
  ) {
    return;
  }

  if (

    announcement.created_by_user !==
    actor.userId

  ) {

    throw new StudentError(
      403,
      "You cannot manage this announcement"
    );
  }
}

// ==========================================
// VALIDATE AUDIENCE AND SCOPE
// ==========================================

async function validateTarget(
  tx: Prisma.TransactionClient,
  actor: AnnouncementActor,
  data: AnnouncementTarget
) {

  const classAudiences = [

    "student",

    "parent",

    "students_parents",
  ];

  if (
    data.section_id &&
    !data.class_id
  ) {

    throw new StudentError(
      400,
      "Class is required when selecting a section"
    );
  }

  if (
    data.class_id &&
    !data.academic_year_id
  ) {

    throw new StudentError(
      400,
      "Academic year is required for class announcements"
    );
  }

  if (
    data.class_id &&

    !classAudiences.includes(
      data.target_audience
    )
  ) {

    throw new StudentError(
      400,
      "Class announcements must target students or parents"
    );
  }

  if (data.expires_at) {

    if (
      new Date(data.expires_at).getTime()
        <= Date.now()
    ) {

      throw new StudentError(
        400,
        "Expiry date must be in the future"
      );
    }
  }

  // Validate academic year.

  if (data.academic_year_id) {

    const rows = await tx.$queryRaw<
      { id: string }[]
    >(
      Prisma.sql`

        SELECT id

        FROM school_erp.academic_years

        WHERE school_id =
          ${actor.schoolId}::uuid

        AND id =
          ${data.academic_year_id}::uuid

        AND is_current = true

        AND status <> 'completed'

      `
    );

    if (!rows[0]) {

      throw new StudentError(
        400,
        "A current academic year is required"
      );
    }
  }

  // Validate class.

  if (data.class_id) {

    const rows = await tx.$queryRaw<
      { id: string }[]
    >(
      Prisma.sql`

        SELECT id

        FROM school_erp.classes

        WHERE school_id =
          ${actor.schoolId}::uuid

        AND id = ${data.class_id}::uuid

        AND status = 'active'

      `
    );

    if (!rows[0]) {

      throw new StudentError(
        400,
        "Active class not found"
      );
    }
  }

  // Validate section.

  if (data.section_id) {

    const rows = await tx.$queryRaw<
      { id: string }[]
    >(
      Prisma.sql`

        SELECT id

        FROM school_erp.sections

        WHERE school_id =
          ${actor.schoolId}::uuid

        AND class_id =
          ${data.class_id ?? null}::uuid

        AND id =
          ${data.section_id}::uuid

        AND status = 'active'

      `
    );

    if (!rows[0]) {

      throw new StudentError(
        400,
        "Section does not belong to the selected class"
      );
    }
  }

  // Admin may create school-wide announcements.

  if (actor.roles.includes("admin")) {

    return;
  }

  // Teachers must target their assigned section.

  if (

    !data.academic_year_id ||

    !data.class_id ||

    !data.section_id ||

    !classAudiences.includes(
      data.target_audience
    )

  ) {

    throw new StudentError(
      403,
      "Teachers can only announce to students and parents of their assigned section"
    );
  }

  const assignments = await tx.$queryRaw<
    { id: string }[]
  >(
    Prisma.sql`

      SELECT s.id

      FROM school_erp.sections s

      JOIN school_erp.classes c

        ON c.school_id = s.school_id

        AND c.id = s.class_id

      JOIN school_erp.staff st

        ON st.school_id = s.school_id

        AND st.id = s.class_teacher_staff_id

      WHERE s.school_id =
        ${actor.schoolId}::uuid

      AND s.id =
        ${data.section_id}::uuid

      AND s.class_id =
        ${data.class_id}::uuid

      AND st.user_id =
        ${actor.userId}::uuid

      AND st.status = 'active'

      AND st.staff_type = 'teaching'

      AND s.status = 'active'

      AND c.status = 'active'

      AND (

        c.campus_id IS NULL

        OR c.campus_id = st.campus_id
      )

    `
  );

  if (!assignments[0]) {

    throw new StudentError(
      403,
      "You are not the assigned class teacher"
    );
  }
}

// ==========================================
// COMMON ANNOUNCEMENT QUERY
// ==========================================

const announcementDetailsQuery =
  Prisma.sql`

    SELECT

      a.*,

      u.full_name AS created_by_name,

      p.full_name AS published_by_name,

      ar.full_name AS archived_by_name,

      y.name AS academic_year_name,

      c.name AS class_name,

      s.name AS section_name,

      CASE

        WHEN a.status = 'published'

        AND a.expires_at IS NOT NULL

        AND a.expires_at <= CURRENT_TIMESTAMP

        THEN 'expired'

        ELSE a.status

      END AS display_status

    FROM school_erp.announcements a

    LEFT JOIN school_erp.users u

      ON u.school_id = a.school_id

      AND u.id = a.created_by_user

    LEFT JOIN school_erp.users p

      ON p.school_id = a.school_id

      AND p.id = a.published_by_user_id

    LEFT JOIN school_erp.users ar

      ON ar.school_id = a.school_id

      AND ar.id = a.archived_by_user_id

    LEFT JOIN school_erp.academic_years y

      ON y.school_id = a.school_id

      AND y.id = a.academic_year_id

    LEFT JOIN school_erp.classes c

      ON c.school_id = a.school_id

      AND c.id = a.class_id

    LEFT JOIN school_erp.sections s

      ON s.school_id = a.school_id

      AND s.id = a.section_id

  `;

// ==========================================
// READ ANNOUNCEMENT DETAILS
// ==========================================

async function readAnnouncement(
  tx: Prisma.TransactionClient,
  schoolId: string,
  announcementId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      ${announcementDetailsQuery}

      WHERE a.school_id = ${schoolId}::uuid

      AND a.id = ${announcementId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Announcement not found"
    );
  }

  return rows[0];
}

// ==========================================
// 1. CREATE ANNOUNCEMENT
// ==========================================

export async function createAnnouncement(
  actor: AnnouncementActor,
  data: CreateAnnouncementInput
) {

  requireManagementAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await validateTarget(
        tx,
        actor,
        data
      );

      const rows = await tx.$queryRaw<
        { id: string }[]
      >(
        Prisma.sql`

          INSERT INTO
            school_erp.announcements (

              school_id,

              title,

              content,

              target_audience,

              priority,

              academic_year_id,

              class_id,

              section_id,

              expires_at,

              published_at,

              created_by_user,

              status
            )

          VALUES (

            ${actor.schoolId}::uuid,

            ${data.title},

            ${data.content},

            ${data.target_audience},

            ${data.priority},

            ${data.academic_year_id ?? null}::uuid,

            ${data.class_id ?? null}::uuid,

            ${data.section_id ?? null}::uuid,

            ${data.expires_at ?? null}::timestamptz,

            NULL,

            ${actor.userId}::uuid,

            'draft'
          )

          RETURNING id

        `
      );

      return readAnnouncement(
        tx,
        actor.schoolId,
        rows[0]!.id
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 2. GET ANNOUNCEMENTS - MANAGEMENT
// ==========================================

export async function getAnnouncements(
  actor: AnnouncementActor,
  filters: AnnouncementQueryInput
) {

  requireManagementAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      a.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (!actor.roles.includes("admin")) {

    conditions.push(
      Prisma.sql`
        a.created_by_user =
          ${actor.userId}::uuid
      `
    );
  }

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        a.status = ${filters.status}
      `
    );
  }

  if (filters.target_audience) {

    conditions.push(
      Prisma.sql`
        a.target_audience =
          ${filters.target_audience}
      `
    );
  }

  if (filters.priority) {

    conditions.push(
      Prisma.sql`
        a.priority = ${filters.priority}
      `
    );
  }

  if (filters.academic_year_id) {

    conditions.push(
      Prisma.sql`
        a.academic_year_id =
          ${filters.academic_year_id}::uuid
      `
    );
  }

  if (filters.class_id) {

    conditions.push(
      Prisma.sql`
        a.class_id =
          ${filters.class_id}::uuid
      `
    );
  }

  if (filters.section_id) {

    conditions.push(
      Prisma.sql`
        a.section_id =
          ${filters.section_id}::uuid
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (
          a.title ILIKE ${search}

          OR a.content ILIKE ${search}
        )

      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH announcements AS (

      ${announcementDetailsQuery}

      WHERE ${where}
    )

  `;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM announcements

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

            )::integer AS archived_count

          FROM announcements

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
// 3. GET ANNOUNCEMENT BY ID
// ==========================================

export async function getAnnouncementById(
  actor: AnnouncementActor,
  announcementId: string
) {

  requireManagementAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const announcement =
        await requireAnnouncement(
          tx,
          actor.schoolId,
          announcementId
        );

      requireAnnouncementOwner(
        actor,
        announcement
      );

      return readAnnouncement(
        tx,
        actor.schoolId,
        announcementId
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 4. UPDATE DRAFT ANNOUNCEMENT
// ==========================================

export async function updateAnnouncement(
  actor: AnnouncementActor,
  announcementId: string,
  data: UpdateAnnouncementInput
) {

  requireManagementAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const announcement =
        await requireAnnouncement(
          tx,
          actor.schoolId,
          announcementId,
          true
        );

      requireAnnouncementOwner(
        actor,
        announcement
      );

      if (announcement.status !== "draft") {

        throw new StudentError(
          409,
          "Only draft announcements can be edited"
        );
      }

      const merged = {

        title:
          data.title ?? announcement.title,

        content:
          data.content ?? announcement.content,

        target_audience:

          data.target_audience ??
          announcement.target_audience,

        priority:

          data.priority ??
          announcement.priority,

        academic_year_id:

          data.academic_year_id !== undefined

            ? data.academic_year_id

            : announcement.academic_year_id,

        class_id:

          data.class_id !== undefined

            ? data.class_id

            : announcement.class_id,

        section_id:

          data.section_id !== undefined

            ? data.section_id

            : announcement.section_id,

        expires_at:

          data.expires_at !== undefined

            ? data.expires_at

            : announcement.expires_at
                ?.toISOString() ?? null,
      };

      await validateTarget(
        tx,
        actor,
        merged
      );

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.announcements

          SET

            title = ${merged.title},

            content = ${merged.content},

            target_audience =
              ${merged.target_audience},

            priority = ${merged.priority},

            academic_year_id =
              ${merged.academic_year_id}::uuid,

            class_id =
              ${merged.class_id}::uuid,

            section_id =
              ${merged.section_id}::uuid,

            expires_at =
              ${merged.expires_at}::timestamptz,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id =
            ${actor.schoolId}::uuid

          AND id = ${announcementId}::uuid

        `
      );

      return readAnnouncement(
        tx,
        actor.schoolId,
        announcementId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 5. PUBLISH ANNOUNCEMENT
// ==========================================

export async function publishAnnouncement(
  actor: AnnouncementActor,
  announcementId: string
) {

  requireManagementAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const announcement =
        await requireAnnouncement(
          tx,
          actor.schoolId,
          announcementId,
          true
        );

      requireAnnouncementOwner(
        actor,
        announcement
      );

      if (
        announcement.status !== "draft"
      ) {

        throw new StudentError(
          409,
          "Only draft announcements can be published"
        );
      }

      await validateTarget(
        tx,
        actor,
        {

          target_audience:
            announcement.target_audience,

          academic_year_id:
            announcement.academic_year_id,

          class_id:
            announcement.class_id,

          section_id:
            announcement.section_id,

          expires_at:
            announcement.expires_at
              ?.toISOString() ?? null,
        }
      );

      const updated = await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.announcements

          SET

            status = 'published',

            published_at =
              CURRENT_TIMESTAMP,

            published_by_user_id =
              ${actor.userId}::uuid,

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id =
            ${actor.schoolId}::uuid

          AND id = ${announcementId}::uuid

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
          "Announcement is no longer eligible for publication"
        );
      }

      // Bell notification for everyone the announcement is meant for
      await notifyAudience(tx, {
        school_id: actor.schoolId,
        actor_user_id: actor.userId,
        title: `${announcement.priority === "urgent" ? "Urgent announcement" : "New announcement"}: ${announcement.title}`,
        body: previewText(announcement.content),
        notification_type: "announcement",
        reference_id: announcementId,
        target_audience: announcement.target_audience,
        academic_year_id: announcement.academic_year_id,
        class_id: announcement.class_id,
        section_id: announcement.section_id,
      });

      return readAnnouncement(
        tx,
        actor.schoolId,
        announcementId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. ARCHIVE ANNOUNCEMENT
// ==========================================

export async function archiveAnnouncement(
  actor: AnnouncementActor,
  announcementId: string
) {

  requireManagementAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const announcement =
        await requireAnnouncement(
          tx,
          actor.schoolId,
          announcementId,
          true
        );

      requireAnnouncementOwner(
        actor,
        announcement
      );

      if (
        announcement.status === "archived"
      ) {

        throw new StudentError(
          409,
          "Announcement is already archived"
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.announcements

          SET

            status = 'archived',

            archived_at =
              CURRENT_TIMESTAMP,

            archived_by_user_id =
              ${actor.userId}::uuid,

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id =
            ${actor.schoolId}::uuid

          AND id = ${announcementId}::uuid

        `
      );

      return readAnnouncement(
        tx,
        actor.schoolId,
        announcementId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// PERSONAL FEED ACCESS CONDITIONS
// ==========================================

function getFeedConditions(
  actor: AnnouncementActor,
  portal: AnnouncementPortal
): Prisma.Sql[] {

  if (!actor.roles.includes(portal)) {

    throw new StudentError(
      403,
      "Announcement feed access denied"
    );
  }

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      a.school_id = ${actor.schoolId}::uuid
    `,

    Prisma.sql`
      a.status = 'published'
    `,

    Prisma.sql`
      a.published_at <= CURRENT_TIMESTAMP
    `,

    Prisma.sql`

      (
        a.expires_at IS NULL

        OR a.expires_at > CURRENT_TIMESTAMP
      )

    `,

    Prisma.sql`

      (

        a.academic_year_id IS NULL

        OR EXISTS (

          SELECT 1

          FROM school_erp.academic_years y

          WHERE y.school_id = a.school_id

          AND y.id = a.academic_year_id

          AND y.is_current = true

          AND y.status <> 'completed'
        )
      )

    `,
  ];

  const audiences: string[] = [

    "all",

    portal,
  ];

  if (
    portal === "student" ||
    portal === "parent"
  ) {

    audiences.push(
      "students_parents"
    );
  }

  conditions.push(
    Prisma.sql`

      a.target_audience IN (

        ${Prisma.join(audiences)}
      )

    `
  );

  // ========================================
  // STUDENT FEED
  // ========================================

  if (portal === "student") {

    conditions.push(
      Prisma.sql`

        EXISTS (

          SELECT 1

          FROM school_erp.students st

          WHERE st.school_id = a.school_id

          AND st.user_id =
            ${actor.userId}::uuid

          AND st.status = 'active'

          AND (

            (
              a.class_id IS NULL

              AND a.academic_year_id IS NULL
            )

            OR EXISTS (

              SELECT 1

              FROM
                school_erp.student_enrollments e

              JOIN
                school_erp.academic_years y

                ON y.school_id = e.school_id

                AND y.id = e.academic_year_id

              WHERE e.school_id = st.school_id

              AND e.student_id = st.id

              AND e.status = 'active'

              AND y.is_current = true

              AND (

                a.academic_year_id IS NULL

                OR e.academic_year_id =
                  a.academic_year_id
              )

              AND (

                a.class_id IS NULL

                OR e.class_id = a.class_id
              )

              AND (

                a.section_id IS NULL

                OR e.section_id = a.section_id
              )
            )
          )
        )

      `
    );
  }

  // ========================================
  // PARENT FEED
  // ========================================

  else if (portal === "parent") {

    conditions.push(
      Prisma.sql`

        EXISTS (

          SELECT 1

          FROM school_erp.parents_guardians pg

          WHERE pg.school_id = a.school_id

          AND pg.user_id =
            ${actor.userId}::uuid

          AND (

            (
              a.class_id IS NULL

              AND a.academic_year_id IS NULL
            )

            OR EXISTS (

              SELECT 1

              FROM
                school_erp.student_guardians sg

              JOIN school_erp.students st

                ON st.school_id = sg.school_id

                AND st.id = sg.student_id

              JOIN
                school_erp.student_enrollments e

                ON e.school_id = st.school_id

                AND e.student_id = st.id

              JOIN
                school_erp.academic_years y

                ON y.school_id = e.school_id

                AND y.id = e.academic_year_id

              WHERE sg.school_id = pg.school_id

              AND sg.guardian_id = pg.id

              AND st.status = 'active'

              AND e.status = 'active'

              AND y.is_current = true

              AND (

                a.academic_year_id IS NULL

                OR e.academic_year_id =
                  a.academic_year_id
              )

              AND (

                a.class_id IS NULL

                OR e.class_id = a.class_id
              )

              AND (

                a.section_id IS NULL

                OR e.section_id = a.section_id
              )
            )
          )
        )

      `
    );
  }

  // ========================================
  // STAFF AND ADMIN FEEDS
  // ========================================

  else {

    conditions.push(
      Prisma.sql`
        a.class_id IS NULL
      `
    );

    if (portal === "teacher") {

      conditions.push(
        Prisma.sql`

          EXISTS (

            SELECT 1

            FROM school_erp.staff st

            WHERE st.school_id = a.school_id

            AND st.user_id =
              ${actor.userId}::uuid

            AND st.status = 'active'

            AND st.staff_type = 'teaching'
          )

        `
      );
    }
  }

  return conditions;
}

// ==========================================
// SAFE RECIPIENT RESPONSE
// ==========================================

const feedQuery = Prisma.sql`

  SELECT

    a.id,

    a.title,

    a.content,

    a.target_audience,

    a.priority,

    a.academic_year_id,

    a.class_id,

    a.section_id,

    a.published_at,

    a.expires_at,

    u.full_name AS published_by_name,

    c.name AS class_name,

    s.name AS section_name

  FROM school_erp.announcements a

  LEFT JOIN school_erp.users u

    ON u.school_id = a.school_id

    AND u.id = COALESCE(

      a.published_by_user_id,

      a.created_by_user
    )

  LEFT JOIN school_erp.classes c

    ON c.school_id = a.school_id

    AND c.id = a.class_id

  LEFT JOIN school_erp.sections s

    ON s.school_id = a.school_id

    AND s.id = a.section_id

`;

// ==========================================
// 7. GET PERSONAL ANNOUNCEMENTS
// ==========================================

export async function getMyAnnouncements(
  actor: AnnouncementActor,
  portal: AnnouncementPortal,
  filters: AnnouncementFeedQueryInput
) {

  const conditions = getFeedConditions(
    actor,
    portal
  );

  if (filters.priority) {

    conditions.push(
      Prisma.sql`
        a.priority = ${filters.priority}
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (

          a.title ILIKE ${search}

          OR a.content ILIKE ${search}
        )

      `
    );
  }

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
// 8. GET PERSONAL ANNOUNCEMENT DETAILS
// ==========================================

export async function getMyAnnouncementById(
  actor: AnnouncementActor,
  portal: AnnouncementPortal,
  announcementId: string
) {

  const conditions = getFeedConditions(
    actor,
    portal
  );

  conditions.push(
    Prisma.sql`
      a.id = ${announcementId}::uuid
    `
  );

  const rows = await prisma.$queryRaw<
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
      "Announcement not found"
    );
  }

  return rows[0];
}