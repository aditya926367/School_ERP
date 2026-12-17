
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { createNotification } from "./notification.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  CreateAwardInput,
  UpdateAwardInput,
  AwardQueryInput,
  PersonalAwardQueryInput,
} from "../validations/admin/award.validation";

interface AwardRecord {
  id: string;
  student_id: string;
  academic_year_id: string;
  title: string;
  category: string;
  description: string | null;
  award_date: Date;
  achievement_level: string;
  position: string | null;
  organized_by: string | null;
  status: string;
}

const today = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

function requireAdmin(actor: CommunicationActor) {
  if (!actor.roles.includes("admin")) {
    throw new StudentError(403, "Admin access required");
  }
}

function generateAwardCode() {
  return `AWD-${randomUUID().replace(/-/g, "").toUpperCase()}`;
}

async function requireAward(
  tx: Prisma.TransactionClient,
  schoolId: string,
  awardId: string,
  lock = false
) {
  const rows = await tx.$queryRaw<AwardRecord[]>(
    Prisma.sql`
      SELECT *
      FROM school_erp.student_awards
      WHERE school_id = ${schoolId}::uuid
        AND id = ${awardId}::uuid
      ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Award not found");
  }

  return rows[0];
}

async function validateAwardTarget(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  academicYearId: string,
  awardDate: string
) {
  const rows = await tx.$queryRaw<{ id: string }[]>(
    Prisma.sql`
      SELECT st.id

      FROM school_erp.students st

      JOIN school_erp.student_enrollments e
        ON e.school_id = st.school_id
        AND e.student_id = st.id

      JOIN school_erp.academic_years y
        ON y.school_id = e.school_id
        AND y.id = e.academic_year_id

      WHERE st.school_id = ${schoolId}::uuid
        AND st.id = ${studentId}::uuid
        AND y.id = ${academicYearId}::uuid
        AND e.status IN ('active', 'completed', 'transferred')
        AND y.status <> 'planned'
        AND ${awardDate}::date BETWEEN y.start_date AND y.end_date
        AND ${awardDate}::date <= ${today}
    `
  );

  if (!rows[0]) {
    throw new StudentError(
      400,
      "Invalid student enrollment, academic year or award date"
    );
  }
}

const awardDetailsQuery = Prisma.sql`
  SELECT
    a.*,

    CONCAT_WS(
      ' ',
      st.first_name,
      st.last_name
    ) AS student_name,

    st.admission_no,
    y.name AS academic_year,
    c.name AS class_name,
    s.name AS section_name,

    u.full_name AS created_by_name,
    p.full_name AS published_by_name

  FROM school_erp.student_awards a

  JOIN school_erp.students st
    ON st.school_id = a.school_id
    AND st.id = a.student_id

  JOIN school_erp.academic_years y
    ON y.school_id = a.school_id
    AND y.id = a.academic_year_id

  LEFT JOIN school_erp.student_enrollments e
    ON e.school_id = a.school_id
    AND e.student_id = a.student_id
    AND e.academic_year_id = a.academic_year_id

  LEFT JOIN school_erp.classes c
    ON c.school_id = e.school_id
    AND c.id = e.class_id

  LEFT JOIN school_erp.sections s
    ON s.school_id = e.school_id
    AND s.id = e.section_id

  LEFT JOIN school_erp.users u
    ON u.school_id = a.school_id
    AND u.id = a.created_by_user_id

  LEFT JOIN school_erp.users p
    ON p.school_id = a.school_id
    AND p.id = a.published_by_user_id
`;

async function readAward(
  tx: Prisma.TransactionClient,
  schoolId: string,
  awardId: string
) {
  const rows = await tx.$queryRaw<unknown[]>(
    Prisma.sql`
      ${awardDetailsQuery}

      WHERE a.school_id = ${schoolId}::uuid
        AND a.id = ${awardId}::uuid
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Award not found");
  }

  return rows[0];
}

// 1. CREATE AWARD

export async function createAward(
  actor: CommunicationActor,
  data: CreateAwardInput
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    await validateAwardTarget(
      tx,
      actor.schoolId,
      data.student_id,
      data.academic_year_id,
      data.award_date
    );

    const rows = await tx.$queryRaw<{ id: string }[]>(
      Prisma.sql`
        INSERT INTO school_erp.student_awards (
          school_id,
          student_id,
          academic_year_id,
          award_code,
          title,
          category,
          description,
          award_date,
          achievement_level,
          position,
          organized_by,
          status,
          created_by_user_id
        )
        VALUES (
          ${actor.schoolId}::uuid,
          ${data.student_id}::uuid,
          ${data.academic_year_id}::uuid,
          ${generateAwardCode()},
          ${data.title},
          ${data.category},
          ${data.description ?? null},
          ${data.award_date}::date,
          ${data.achievement_level},
          ${data.position ?? null},
          ${data.organized_by ?? null},
          'draft',
          ${actor.userId}::uuid
        )
        RETURNING id
      `
    );

    return readAward(
      tx,
      actor.schoolId,
      rows[0]!.id
    );
  }, {
    isolationLevel: "Serializable",
  });
}

// 2. GET AWARDS

export async function getAwards(
  actor: CommunicationActor,
  filters: AwardQueryInput
) {
  requireAdmin(actor);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`a.school_id = ${actor.schoolId}::uuid`,
  ];

  if (filters.student_id) {
    conditions.push(Prisma.sql`
      a.student_id = ${filters.student_id}::uuid
    `);
  }

  if (filters.academic_year_id) {
    conditions.push(Prisma.sql`
      a.academic_year_id = ${filters.academic_year_id}::uuid
    `);
  }

  if (filters.category) {
    conditions.push(Prisma.sql`
      a.category = ${filters.category}
    `);
  }

  if (filters.achievement_level) {
    conditions.push(Prisma.sql`
      a.achievement_level = ${filters.achievement_level}
    `);
  }

  if (filters.status) {
    conditions.push(Prisma.sql`
      a.status = ${filters.status}
    `);
  }

  if (filters.search) {
    const search = `%${filters.search}%`;

    conditions.push(Prisma.sql`
      (
        a.title ILIKE ${search}
        OR a.award_code ILIKE ${search}
        OR st.admission_no ILIKE ${search}
        OR CONCAT_WS(
          ' ',
          st.first_name,
          st.last_name
        ) ILIKE ${search}
      )
    `);
  }

  const base = Prisma.sql`
    WITH awards AS (
      ${awardDetailsQuery}
      WHERE ${Prisma.join(conditions, " AND ")}
    )
  `;

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        ${base}

        SELECT *
        FROM awards

        ORDER BY award_date DESC, id

        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const summaries = await tx.$queryRaw<
      {
        total: number;
        draft_count: number;
        published_count: number;
        archived_count: number;
        academic_count: number;
        sports_count: number;
        cultural_count: number;
      }[]
    >(
      Prisma.sql`
        ${base}

        SELECT
          COUNT(*)::integer AS total,

          COUNT(*) FILTER (
            WHERE status = 'draft'
          )::integer AS draft_count,

          COUNT(*) FILTER (
            WHERE status = 'published'
          )::integer AS published_count,

          COUNT(*) FILTER (
            WHERE status = 'archived'
          )::integer AS archived_count,

          COUNT(*) FILTER (
            WHERE category = 'academic'
          )::integer AS academic_count,

          COUNT(*) FILTER (
            WHERE category = 'sports'
          )::integer AS sports_count,

          COUNT(*) FILTER (
            WHERE category = 'cultural'
          )::integer AS cultural_count

        FROM awards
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
  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 3. GET AWARD DETAILS

export async function getAwardById(
  actor: CommunicationActor,
  awardId: string
) {
  requireAdmin(actor);

  return readAward(
    prisma,
    actor.schoolId,
    awardId
  );
}

// 4. UPDATE DRAFT AWARD

export async function updateAward(
  actor: CommunicationActor,
  awardId: string,
  data: UpdateAwardInput
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const award = await requireAward(
      tx,
      actor.schoolId,
      awardId,
      true
    );

    if (award.status !== "draft") {
      throw new StudentError(
        409,
        "Only draft awards can be edited"
      );
    }

    const awardDate =
      data.award_date ??
      award.award_date.toISOString().slice(0, 10);

    await validateAwardTarget(
      tx,
      actor.schoolId,
      award.student_id,
      award.academic_year_id,
      awardDate
    );

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.student_awards

        SET
          title = ${data.title ?? award.title},

          category = ${data.category ?? award.category},

          description = ${
            data.description !== undefined
              ? data.description
              : award.description
          },

          award_date = ${awardDate}::date,

          achievement_level = ${
            data.achievement_level ??
            award.achievement_level
          },

          position = ${
            data.position !== undefined
              ? data.position
              : award.position
          },

          organized_by = ${
            data.organized_by !== undefined
              ? data.organized_by
              : award.organized_by
          },

          updated_at = CURRENT_TIMESTAMP

        WHERE school_id = ${actor.schoolId}::uuid
          AND id = ${awardId}::uuid
      `
    );

    return readAward(
      tx,
      actor.schoolId,
      awardId
    );
  }, {
    isolationLevel: "Serializable",
  });
}

// 5. PUBLISH AWARD

export async function publishAward(
  actor: CommunicationActor,
  awardId: string
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const award = await requireAward(
      tx,
      actor.schoolId,
      awardId,
      true
    );

    if (award.status !== "draft") {
      throw new StudentError(
        409,
        "Only draft awards can be published"
      );
    }

    await validateAwardTarget(
      tx,
      actor.schoolId,
      award.student_id,
      award.academic_year_id,
      award.award_date.toISOString().slice(0, 10)
    );

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.student_awards

        SET
          status = 'published',
          published_at = CURRENT_TIMESTAMP,
          published_by_user_id = ${actor.userId}::uuid,
          updated_at = CURRENT_TIMESTAMP

        WHERE school_id = ${actor.schoolId}::uuid
          AND id = ${awardId}::uuid
      `
    );

    const recipients = await tx.$queryRaw<
      { user_id: string }[]
    >(
      Prisma.sql`
        WITH recipients AS (
          SELECT
            st.user_id,
            'student'::text AS required_role

          FROM school_erp.students st

          WHERE st.school_id = ${actor.schoolId}::uuid
            AND st.id = ${award.student_id}::uuid
            AND st.user_id IS NOT NULL

          UNION ALL

          SELECT
            pg.user_id,
            'parent'::text AS required_role

          FROM school_erp.student_guardians sg

          JOIN school_erp.parents_guardians pg
            ON pg.school_id = sg.school_id
            AND pg.id = sg.guardian_id

          WHERE sg.school_id = ${actor.schoolId}::uuid
            AND sg.student_id = ${award.student_id}::uuid
            AND pg.user_id IS NOT NULL
        )

        SELECT DISTINCT r.user_id

        FROM recipients r

        JOIN school_erp.users u
          ON u.id = r.user_id
          AND u.school_id = ${actor.schoolId}::uuid

        JOIN school_erp.user_roles ur
          ON ur.school_id = u.school_id
          AND ur.user_id = u.id

        JOIN school_erp.roles role
          ON role.school_id = ur.school_id
          AND role.id = ur.role_id

        WHERE u.status = 'active'
          AND role.role_code = r.required_role
      `
    );

    for (const recipient of recipients) {
      await createNotification(tx, {
        school_id: actor.schoolId,
        user_id: recipient.user_id,
        title: "New student achievement",
        body: "A new achievement has been published in your portal.",
        notification_type: "general",
        reference_id: awardId,
      });
    }

    return readAward(
      tx,
      actor.schoolId,
      awardId
    );
  }, {
    isolationLevel: "Serializable",
    timeout: 30000,
  });
}

// 6. ARCHIVE AWARD

export async function archiveAward(
  actor: CommunicationActor,
  awardId: string
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const award = await requireAward(
      tx,
      actor.schoolId,
      awardId,
      true
    );

    if (award.status === "archived") {
      throw new StudentError(
        409,
        "Award is already archived"
      );
    }

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.student_awards

        SET
          status = 'archived',
          archived_at = CURRENT_TIMESTAMP,
          archived_by_user_id = ${actor.userId}::uuid,
          updated_at = CURRENT_TIMESTAMP

        WHERE school_id = ${actor.schoolId}::uuid
          AND id = ${awardId}::uuid
      `
    );

    return readAward(
      tx,
      actor.schoolId,
      awardId
    );
  }, {
    isolationLevel: "Serializable",
  });
}

// PERSONAL ACCESS RULES

function personalAccess(
  actor: CommunicationActor,
  portal: "student" | "parent"
) {
  if (!actor.roles.includes(portal)) {
    throw new StudentError(
      403,
      "Award access denied"
    );
  }

  if (portal === "student") {
    return Prisma.sql`
      EXISTS (
        SELECT 1

        FROM school_erp.students st

        WHERE st.school_id = a.school_id
          AND st.id = a.student_id
          AND st.user_id = ${actor.userId}::uuid
      )
    `;
  }

  return Prisma.sql`
    EXISTS (
      SELECT 1

      FROM school_erp.student_guardians sg

      JOIN school_erp.parents_guardians pg
        ON pg.school_id = sg.school_id
        AND pg.id = sg.guardian_id

      WHERE sg.school_id = a.school_id
        AND sg.student_id = a.student_id
        AND pg.user_id = ${actor.userId}::uuid
    )
  `;
}

const personalQuery = Prisma.sql`
  SELECT
    a.id,
    a.student_id,
    a.academic_year_id,
    a.award_code,
    a.title,
    a.category,
    a.description,
    a.award_date,
    a.achievement_level,
    a.position,
    a.organized_by,
    a.published_at,

    CONCAT_WS(
      ' ',
      st.first_name,
      st.last_name
    ) AS student_name,

    y.name AS academic_year

  FROM school_erp.student_awards a

  JOIN school_erp.students st
    ON st.school_id = a.school_id
    AND st.id = a.student_id

  JOIN school_erp.academic_years y
    ON y.school_id = a.school_id
    AND y.id = a.academic_year_id
`;

// 7. GET PERSONAL AWARDS

export async function getMyAwards(
  actor: CommunicationActor,
  portal: "student" | "parent",
  filters: PersonalAwardQueryInput
) {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`a.school_id = ${actor.schoolId}::uuid`,
    Prisma.sql`a.status = 'published'`,
    personalAccess(actor, portal),
  ];

  if (filters.student_id) {
    conditions.push(Prisma.sql`
      a.student_id = ${filters.student_id}::uuid
    `);
  }

  if (filters.academic_year_id) {
    conditions.push(Prisma.sql`
      a.academic_year_id = ${filters.academic_year_id}::uuid
    `);
  }

  if (filters.category) {
    conditions.push(Prisma.sql`
      a.category = ${filters.category}
    `);
  }

  const base = Prisma.sql`
    WITH awards AS (
      ${personalQuery}
      WHERE ${Prisma.join(conditions, " AND ")}
    )
  `;

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        ${base}

        SELECT *
        FROM awards

        ORDER BY award_date DESC, id

        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(
      Prisma.sql`
        ${base}

        SELECT COUNT(*)::integer AS total
        FROM awards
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

// 8. GET PERSONAL AWARD DETAILS

export async function getMyAwardById(
  actor: CommunicationActor,
  portal: "student" | "parent",
  awardId: string
) {
  const rows = await prisma.$queryRaw<unknown[]>(
    Prisma.sql`
      ${personalQuery}

      WHERE a.school_id = ${actor.schoolId}::uuid
        AND a.id = ${awardId}::uuid
        AND a.status = 'published'
        AND ${personalAccess(actor, portal)}
    `
  );

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Award not found"
    );
  }

  return rows[0];
}
