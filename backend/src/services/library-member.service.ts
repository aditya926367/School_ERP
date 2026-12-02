import { Prisma } from "@prisma/client";

import { randomUUID } from "node:crypto";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import {
  requireLibraryAccess,
} from "./library-catalog.service";

import type {
  LibraryActor,
} from "./library-catalog.service";

import type {
  CreateLibraryMemberInput,
  UpdateLibraryMemberInput,
  UpdateMemberStatusInput,
  LibraryMemberQueryInput,
} from "../validations/library-member.validation";

// ==========================================
// TYPES
// ==========================================

interface LibraryMemberRecord {

  id: string;
  school_id: string;
  student_id: string | null;
  staff_id: string | null;
  member_code: string;
  member_type: string;
  joined_on: Date;
  status: string;
  borrowing_limit: number;
  remarks: string | null;
}

// ==========================================
// SCHOOL DATE
// ==========================================

const schoolToday = Prisma.sql`
  (
    CURRENT_TIMESTAMP
    AT TIME ZONE 'Asia/Kolkata'
  )::date
`;

// ==========================================
// GENERATE MEMBERSHIP CODE
// ==========================================

function generateMemberCode(
  type: "student" | "staff"
) {

  const prefix =
    type === "student"
      ? "LIB-STU"
      : "LIB-STF";

  return `${prefix}-${
    randomUUID()
      .replace(/-/g, "")
      .toUpperCase()
  }`;
}

// ==========================================
// REQUIRE MEMBER
// ==========================================

export async function requireLibraryMember(
  tx: Prisma.TransactionClient,
  schoolId: string,
  memberId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<
    LibraryMemberRecord[]
  >(
    Prisma.sql`

      SELECT *

      FROM school_erp.library_members

      WHERE school_id = ${schoolId}::uuid

      AND id = ${memberId}::uuid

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
      "Library member not found"
    );
  }

  return rows[0];
}

// ==========================================
// VALIDATE STUDENT / STAFF
// ==========================================

async function validateMemberPerson(
  tx: Prisma.TransactionClient,
  schoolId: string,
  memberType: string,
  personId: string
) {

  if (memberType === "student") {

    const student = await tx.students.findFirst({

      where: {
        school_id: schoolId,
        id: personId,
        status: "active",
      },

      select: {
        id: true,
      },
    });

    if (!student) {

      throw new StudentError(
        400,
        "Active student not found"
      );
    }

    return;
  }

  if (memberType === "staff") {

    const staff = await tx.staff.findFirst({

      where: {
        school_id: schoolId,
        id: personId,
        status: "active",
      },

      select: {
        id: true,
      },
    });

    if (!staff) {

      throw new StudentError(
        400,
        "Active staff member not found"
      );
    }

    return;
  }

  throw new StudentError(
    400,
    "Invalid member type"
  );
}

// ==========================================
// COUNT OPEN BOOK ISSUES
// ==========================================

export async function countOpenBookIssues(
  tx: Prisma.TransactionClient,
  schoolId: string,
  memberId: string
) {

  const rows = await tx.$queryRaw<
    { total: number }[]
  >(
    Prisma.sql`

      SELECT COUNT(*)::integer AS total

      FROM school_erp.library_book_issues

      WHERE school_id = ${schoolId}::uuid

      AND member_id = ${memberId}::uuid

      AND returned_on IS NULL

    `
  );

  return rows[0]?.total ?? 0;
}

// ==========================================
// MEMBER DETAILS QUERY
// ==========================================

const memberDetailsQuery = Prisma.sql`

  SELECT

    m.*,

    CASE

      WHEN m.member_type = 'student'

      THEN CONCAT_WS(
        ' ',
        st.first_name,
        st.last_name
      )

      ELSE CONCAT_WS(
        ' ',
        sf.first_name,
        sf.last_name
      )

    END AS member_name,

    CASE

      WHEN m.member_type = 'student'

      THEN st.admission_no

      ELSE sf.staff_code

    END AS person_code,

    CASE

      WHEN m.member_type = 'student'

      THEN st.status

      ELSE sf.status

    END AS person_status,

    sf.designation,

    sf.staff_type,

    issues.total_issued_books,

    issues.currently_borrowed,

    issues.overdue_books,

    GREATEST(

      m.borrowing_limit
        - issues.currently_borrowed,

      0

    ) AS remaining_borrowing_limit,

    fines.outstanding_fines

  FROM school_erp.library_members m

  LEFT JOIN school_erp.students st

    ON st.school_id = m.school_id

    AND st.id = m.student_id

  LEFT JOIN school_erp.staff sf

    ON sf.school_id = m.school_id

    AND sf.id = m.staff_id

  LEFT JOIN LATERAL (

    SELECT

      COUNT(*)::integer
        AS total_issued_books,

      COUNT(*) FILTER (

        WHERE i.returned_on IS NULL

      )::integer AS currently_borrowed,

      COUNT(*) FILTER (

        WHERE i.returned_on IS NULL

        AND i.due_date < ${schoolToday}

      )::integer AS overdue_books

    FROM school_erp.library_book_issues i

    WHERE i.school_id = m.school_id

    AND i.member_id = m.id

  ) issues ON TRUE

  LEFT JOIN LATERAL (

    SELECT

      COALESCE(

        SUM(
          GREATEST(
            f.amount - f.paid_amount,
            0
          )
        ),

        0

      )::text AS outstanding_fines

    FROM school_erp.library_book_fines f

    INNER JOIN school_erp.library_book_issues i

      ON i.school_id = f.school_id

      AND i.id = f.issue_id

    WHERE i.school_id = m.school_id

    AND i.member_id = m.id

    AND f.status IN (
      'unpaid',
      'partially_paid'
    )

  ) fines ON TRUE

`;

// ==========================================
// READ MEMBER DETAILS
// ==========================================

async function readMemberDetails(
  tx: Prisma.TransactionClient,
  schoolId: string,
  memberId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      ${memberDetailsQuery}

      WHERE m.school_id = ${schoolId}::uuid

      AND m.id = ${memberId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Library member not found"
    );
  }

  return rows[0];
}

// ==========================================
// 1. CREATE LIBRARY MEMBER
// ==========================================

export async function createLibraryMember(
  actor: LibraryActor,
  data: CreateLibraryMemberInput
) {

  requireLibraryAccess(actor);

  const studentId =
    data.member_type === "student"
      ? data.student_id
      : null;

  const staffId =
    data.member_type === "staff"
      ? data.staff_id
      : null;

  const personId =
    data.member_type === "student"
      ? data.student_id
      : data.staff_id;

  const memberCode =
    data.member_code ??
    generateMemberCode(data.member_type);

  const borrowingLimit =
    data.borrowing_limit ??
    (
      data.member_type === "student"
        ? 3
        : 5
    );

  return prisma.$transaction(

    async (tx) => {

      await validateMemberPerson(
        tx,
        actor.schoolId,
        data.member_type,
        personId
      );

      const rows = await tx.$queryRaw<
        LibraryMemberRecord[]
      >(
        Prisma.sql`

          INSERT INTO school_erp.library_members (

            school_id,

            student_id,

            staff_id,

            member_code,

            member_type,

            joined_on,

            borrowing_limit,

            remarks,

            status
          )

          VALUES (

            ${actor.schoolId}::uuid,

            ${studentId}::uuid,

            ${staffId}::uuid,

            ${memberCode},

            ${data.member_type},

            ${schoolToday},

            ${borrowingLimit},

            ${data.remarks ?? null},

            'active'
          )

          ON CONFLICT DO NOTHING

          RETURNING *

        `
      );

      if (!rows[0]) {

        throw new StudentError(
          409,
          "Membership or membership code already exists"
        );
      }

      return readMemberDetails(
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
// 2. GET ALL LIBRARY MEMBERS
// ==========================================

export async function getLibraryMembers(
  actor: LibraryActor,
  filters: LibraryMemberQueryInput
) {

  requireLibraryAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      m.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (filters.member_type) {

    conditions.push(
      Prisma.sql`
        m.member_type = ${filters.member_type}
      `
    );
  }

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        m.status = ${filters.status}
      `
    );
  }

  if (filters.student_id) {

    conditions.push(
      Prisma.sql`
        m.student_id = ${filters.student_id}::uuid
      `
    );
  }

  if (filters.staff_id) {

    conditions.push(
      Prisma.sql`
        m.staff_id = ${filters.staff_id}::uuid
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (

          m.member_code ILIKE ${search}

          OR st.admission_no ILIKE ${search}

          OR sf.staff_code ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            st.first_name,
            st.last_name
          ) ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            sf.first_name,
            sf.last_name
          ) ILIKE ${search}
        )

      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH members AS (

      ${memberDetailsQuery}

      WHERE ${where}
    )

  `;

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(

    async (tx) => {

      const members = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM members

          ORDER BY member_name, id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          active_count: number;
          inactive_count: number;
          suspended_count: number;
          student_count: number;
          staff_count: number;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COUNT(*) FILTER (
              WHERE status = 'active'
            )::integer AS active_count,

            COUNT(*) FILTER (
              WHERE status = 'inactive'
            )::integer AS inactive_count,

            COUNT(*) FILTER (
              WHERE status = 'suspended'
            )::integer AS suspended_count,

            COUNT(*) FILTER (
              WHERE member_type = 'student'
            )::integer AS student_count,

            COUNT(*) FILTER (
              WHERE member_type = 'staff'
            )::integer AS staff_count

          FROM members

        `
      );

      const summary = summaries[0]!;

      return {

        members,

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
// 3. GET MEMBER DETAILS
// ==========================================

export async function getLibraryMemberById(
  actor: LibraryActor,
  memberId: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const member = await readMemberDetails(
        tx,
        actor.schoolId,
        memberId
      );

      const borrowedBooks =
        await tx.$queryRaw(
          Prisma.sql`

            SELECT

              i.id,

              i.copy_id,

              b.id AS book_id,

              b.title,

              c.barcode,

              i.issued_on,

              i.due_date,

              i.status,

              GREATEST(

                ${schoolToday} - i.due_date,

                0

              ) AS overdue_days

            FROM school_erp.library_book_issues i

            INNER JOIN school_erp.library_book_copies c

              ON c.school_id = i.school_id

              AND c.id = i.copy_id

            INNER JOIN school_erp.library_books b

              ON b.school_id = c.school_id

              AND b.id = c.book_id

            WHERE i.school_id = ${actor.schoolId}::uuid

            AND i.member_id = ${memberId}::uuid

            AND i.returned_on IS NULL

            ORDER BY i.due_date, i.id

          `
        );

      return {

        ...member,

        borrowed_books: borrowedBooks,
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 4. UPDATE LIBRARY MEMBER
// ==========================================

export async function updateLibraryMember(
  actor: LibraryActor,
  memberId: string,
  data: UpdateLibraryMemberInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await requireLibraryMember(
        tx,
        actor.schoolId,
        memberId,
        true
      );

      const updates: Prisma.Sql[] = [

        Prisma.sql`
          updated_at = CURRENT_TIMESTAMP
        `,
      ];

      if (data.borrowing_limit !== undefined) {

        const borrowed =
          await countOpenBookIssues(
            tx,
            actor.schoolId,
            memberId
          );

        if (data.borrowing_limit < borrowed) {

          throw new StudentError(
            409,
            "Borrowing limit cannot be lower than currently borrowed books"
          );
        }

        updates.push(
          Prisma.sql`
            borrowing_limit = ${data.borrowing_limit}
          `
        );
      }

      if (data.remarks !== undefined) {

        updates.push(
          Prisma.sql`
            remarks = ${data.remarks}
          `
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_members

          SET ${Prisma.join(updates, ", ")}

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${memberId}::uuid

        `
      );

      return readMemberDetails(
        tx,
        actor.schoolId,
        memberId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 5. UPDATE MEMBERSHIP STATUS
// ==========================================

export async function updateLibraryMemberStatus(
  actor: LibraryActor,
  memberId: string,
  data: UpdateMemberStatusInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const member =
        await requireLibraryMember(
          tx,
          actor.schoolId,
          memberId,
          true
        );

      if (data.status === "active") {

        const personId =
          member.member_type === "student"
            ? member.student_id
            : member.staff_id;

        if (!personId) {

          throw new StudentError(
            409,
            "Membership person is not linked"
          );
        }

        await validateMemberPerson(
          tx,
          actor.schoolId,
          member.member_type,
          personId
        );
      }

      if (data.status === "inactive") {

        const borrowed =
          await countOpenBookIssues(
            tx,
            actor.schoolId,
            memberId
          );

        if (borrowed > 0) {

          throw new StudentError(
            409,
            "Return all borrowed books before deactivating membership"
          );
        }
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_members

          SET

            status = ${data.status},

            remarks = ${data.remarks},

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${memberId}::uuid

        `
      );

      return readMemberDetails(
        tx,
        actor.schoolId,
        memberId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. GET MEMBERSHIP BY CODE
// ==========================================

export async function getLibraryMemberByCode(
  actor: LibraryActor,
  memberCode: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const rows = await tx.$queryRaw<
        { id: string }[]
      >(
        Prisma.sql`

          SELECT id

          FROM school_erp.library_members

          WHERE school_id = ${actor.schoolId}::uuid

          AND LOWER(member_code) =
            LOWER(${memberCode})

          LIMIT 1

        `
      );

      if (!rows[0]) {

        throw new StudentError(
          404,
          "Library membership code not found"
        );
      }

      return readMemberDetails(
        tx,
        actor.schoolId,
        rows[0].id
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}