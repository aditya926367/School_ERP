import { Prisma } from "@prisma/client";

import { randomUUID } from "node:crypto";

import prisma from "../lib/prisma";

import {
  BORROW_LIMIT_MAX,
  getActorCampusId,
  getLibraryPolicy,
  memberCampusSql,
  requireMemberInCampus,
  rulesFor,
} from "./library-policy";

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
  MemberCandidateQueryInput,
  MemberCandidateSearchInput,
} from "../validations/library/library-member.validation";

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
// ELIGIBILITY
// ==========================================
// The library lends to students and teachers only. Teachers are stored
// as staff (member_type 'staff', staff.staff_type 'teaching'); the
// member_type value is kept for existing records and reports.

export const TEACHER_STAFF_TYPE = "teaching";

export const NON_TEACHER_MEMBER_MESSAGE =
  "Only students and teachers can be library members. Non-teaching staff are not eligible.";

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
// CAMPUS SCOPE
// ==========================================

// Library books are school-wide (library tables have no campus column).
// People are not: a librarian assigned to a campus may only register and
// look up students / staff of that campus (or with no campus set).
// Admins work across the whole school.

function requireSameCampus(
  actorCampusId: string | null,
  personCampusId: string | null,
  label: string
) {

  if (
    actorCampusId &&
    personCampusId &&
    personCampusId !== actorCampusId
  ) {
    throw new StudentError(
      403,
      `This ${label} belongs to another campus`
    );
  }
}

// Borrowing limit must fit the member type (Library Setup uses the same caps).
function requireBorrowingLimit(
  memberType: string,
  limit: number
) {

  const max = memberType === "student"
    ? BORROW_LIMIT_MAX.student
    : BORROW_LIMIT_MAX.staff;

  if (limit < 1 || limit > max) {
    throw new StudentError(
      400,
      `Borrowing limit for ${memberType} members must be from 1 to ${max}`
    );
  }
}

// ==========================================
// VALIDATE STUDENT / STAFF
// ==========================================

async function validateMemberPerson(
  tx: Prisma.TransactionClient,
  schoolId: string,
  memberType: string,
  personId: string,
  actorCampusId: string | null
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
        campus_id: true,
      },
    });

    if (!student) {

      throw new StudentError(
        400,
        "Active student not found"
      );
    }

    requireSameCampus(actorCampusId, student.campus_id, "student");

    return;
  }

  if (memberType === "staff") {

    // Library membership is for students and teachers only.
    // Teachers are staff rows with staff_type = 'teaching'.
    const staff = await tx.staff.findFirst({

      where: {
        school_id: schoolId,
        id: personId,
        status: "active",
      },

      select: {
        id: true,
        campus_id: true,
        staff_type: true,
      },
    });

    if (!staff) {

      throw new StudentError(
        400,
        "Active teacher not found"
      );
    }

    if (staff.staff_type !== TEACHER_STAFF_TYPE) {

      throw new StudentError(
        400,
        NON_TEACHER_MEMBER_MESSAGE
      );
    }

    requireSameCampus(actorCampusId, staff.campus_id, "teacher");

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

    -- Current class of a student member (latest academic year).
    enr.class_name,

    enr.section_name,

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

    SELECT c.name AS class_name, s.name AS section_name

    FROM school_erp.student_enrollments e

    INNER JOIN school_erp.academic_years y
      ON y.school_id = e.school_id
      AND y.id = e.academic_year_id

    INNER JOIN school_erp.classes c
      ON c.school_id = e.school_id
      AND c.id = e.class_id

    LEFT JOIN school_erp.sections s
      ON s.school_id = e.school_id
      AND s.id = e.section_id

    WHERE m.member_type = 'student'
    AND e.school_id = m.school_id
    AND e.student_id = m.student_id

    ORDER BY y.is_current DESC, y.start_date DESC

    LIMIT 1

  ) enr ON TRUE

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

  if (data.borrowing_limit !== undefined) {
    requireBorrowingLimit(data.member_type, data.borrowing_limit);
  }

  return prisma.$transaction(

    async (tx) => {

      await validateMemberPerson(
        tx,
        actor.schoolId,
        data.member_type,
        personId,
        await getActorCampusId(tx, actor)
      );

      // Default limit: Library Setup max books for the member type.
      const borrowingLimit =
        data.borrowing_limit ??
        rulesFor(
          await getLibraryPolicy(tx, actor.schoolId),
          data.member_type
        ).max_books;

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

  const campusId = await getActorCampusId(prisma, actor);


  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      m.school_id = ${actor.schoolId}::uuid
    `,

    memberCampusSql("m", campusId),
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

      await requireMemberInCampus(tx, actor, memberId);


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

      await requireMemberInCampus(tx, actor, memberId);


      const member = await requireLibraryMember(
        tx,
        actor.schoolId,
        memberId,
        true
      );

      if (data.borrowing_limit !== undefined) {
        requireBorrowingLimit(member.member_type, data.borrowing_limit);
      }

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

      await requireMemberInCampus(tx, actor, memberId);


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
          personId,
          await getActorCampusId(tx, actor)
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
        { id: string; member_code: string }[]
      >(
        Prisma.sql`

          SELECT id, member_code

          FROM school_erp.library_members

          WHERE school_id = ${actor.schoolId}::uuid

          AND LOWER(member_code) =
            LOWER(${memberCode})

          ORDER BY member_code, id

          LIMIT 20

        `
      );

      // Exact match first; a case-insensitive match only when it is the
      // only one (codes are unique per school with exact letter case).
      const exact = rows.filter((r) => r.member_code === memberCode);
      const match = exact.length === 1
        ? exact[0]
        : rows.length === 1
          ? rows[0]
          : undefined;

      if (!match && rows.length > 1) {

        throw new StudentError(
          409,
          "More than one membership matches this code with different letter case. Type the code exactly."
        );
      }

      // Not a membership code: try a student admission number or a
      // teacher code (teaching staff only), linked to a membership.
      let personMatchId: string | undefined;

      if (!match && rows.length === 0) {

        const people = await tx.$queryRaw<
          { id: string; code: string }[]
        >(
          Prisma.sql`

            SELECT m.id, st.admission_no AS code
            FROM school_erp.library_members m
            JOIN school_erp.students st
              ON st.school_id = m.school_id
              AND st.id = m.student_id
            WHERE m.school_id = ${actor.schoolId}::uuid
            AND m.member_type = 'student'
            AND LOWER(st.admission_no) = LOWER(${memberCode})

            UNION ALL

            SELECT m.id, sf.staff_code AS code
            FROM school_erp.library_members m
            JOIN school_erp.staff sf
              ON sf.school_id = m.school_id
              AND sf.id = m.staff_id
            WHERE m.school_id = ${actor.schoolId}::uuid
            AND m.member_type = 'staff'
            AND sf.staff_type = ${TEACHER_STAFF_TYPE}
            AND LOWER(sf.staff_code) = LOWER(${memberCode})

            LIMIT 20
          `
        );

        const exactPeople = people.filter((p) => p.code === memberCode);
        const person = exactPeople.length === 1
          ? exactPeople[0]
          : people.length === 1
            ? people[0]
            : undefined;

        if (!person && people.length > 1) {

          throw new StudentError(
            409,
            "More than one member matches this admission number / teacher code. Use the membership code."
          );
        }

        personMatchId = person?.id;
      }

      const memberId = match?.id ?? personMatchId;

      if (!memberId) {

        throw new StudentError(
          404,
          "No library member found with this membership code, admission number or teacher code"
        );
      }

      await requireMemberInCampus(tx, actor, memberId);

      return readMemberDetails(
        tx,
        actor.schoolId,
        memberId
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}
// ==========================================
// 7. FIND STUDENT / TEACHER FOR NEW MEMBERSHIP
// ==========================================

// Lets library staff find a student (by admission number) or a staff
// member (by staff code) in their own school before creating a membership,
// without needing access to the admin student / staff modules.
//
// Codes are unique per school only with exact letter case, so the match is:
// 1. an exact match, if there is one;
// 2. otherwise a case-insensitive match, but only when exactly one person
//    matches. Several matches are reported, never guessed.
// A librarian assigned to a campus only finds people of that campus.

type CandidateRow = {
  person_id: string;
  person_code: string;
  person_name: string;
  person_status: string;
  campus_id: string | null;
  class_name?: string | null;
  section_name?: string | null;
  designation?: string | null;
  member_id: string | null;
  member_code: string | null;
  member_status: string | null;
};

function pickCandidate(
  rows: CandidateRow[],
  code: string,
  label: string
) {

  const exact = rows.filter((r) => r.person_code === code);

  if (exact.length === 1) {
    return exact[0]!;
  }

  if (rows.length === 1) {
    return rows[0]!;
  }

  if (rows.length > 1) {
    throw new StudentError(
      409,
      `More than one ${label} matches "${code}" with different letter case. Type the code exactly as recorded.`
    );
  }

  return null;
}

export async function findMemberCandidate(
  actor: LibraryActor,
  query: MemberCandidateQueryInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const actorCampusId = await getActorCampusId(tx, actor);

      const campusFilter = (column: Prisma.Sql) =>
        actorCampusId
          ? Prisma.sql`AND (${column} IS NULL OR ${column} = ${actorCampusId}::uuid)`
          : Prisma.empty;

      if (query.member_type === "student") {

        const rows = await tx.$queryRaw<CandidateRow[]>(
          Prisma.sql`

            SELECT
              st.id AS person_id,
              st.admission_no AS person_code,
              CONCAT_WS(' ', st.first_name, st.last_name) AS person_name,
              st.status AS person_status,
              st.campus_id,
              enr.class_name,
              enr.section_name,
              m.id AS member_id,
              m.member_code,
              m.status AS member_status

            FROM school_erp.students st

            LEFT JOIN LATERAL (
              SELECT c.name AS class_name, s.name AS section_name
              FROM school_erp.student_enrollments e
              INNER JOIN school_erp.academic_years y
                ON y.school_id = e.school_id
                AND y.id = e.academic_year_id
              INNER JOIN school_erp.classes c
                ON c.school_id = e.school_id
                AND c.id = e.class_id
              LEFT JOIN school_erp.sections s
                ON s.school_id = e.school_id
                AND s.id = e.section_id
              WHERE e.school_id = st.school_id
              AND e.student_id = st.id
              ORDER BY y.is_current DESC, y.start_date DESC
              LIMIT 1
            ) enr ON TRUE

            LEFT JOIN school_erp.library_members m
              ON m.school_id = st.school_id
              AND m.student_id = st.id

            WHERE st.school_id = ${actor.schoolId}::uuid
            AND LOWER(st.admission_no) = LOWER(${query.code})
            ${campusFilter(Prisma.sql`st.campus_id`)}

            ORDER BY st.admission_no, st.id
            LIMIT 20

          `
        );

        const row = pickCandidate(rows, query.code, "student");

        if (!row) {
          throw new StudentError(
            404,
            "No student found with this admission number"
          );
        }

        const { campus_id: _campus, ...person } = row;
        return { member_type: "student" as const, ...person };
      }

      const rows = await tx.$queryRaw<CandidateRow[]>(
        Prisma.sql`

          SELECT
            sf.id AS person_id,
            sf.staff_code AS person_code,
            CONCAT_WS(' ', sf.first_name, sf.last_name) AS person_name,
            sf.status AS person_status,
            sf.campus_id,
            sf.designation,
            m.id AS member_id,
            m.member_code,
            m.status AS member_status

          FROM school_erp.staff sf

          LEFT JOIN school_erp.library_members m
            ON m.school_id = sf.school_id
            AND m.staff_id = sf.id

          WHERE sf.school_id = ${actor.schoolId}::uuid
          AND sf.staff_type = ${TEACHER_STAFF_TYPE}
          AND LOWER(sf.staff_code) = LOWER(${query.code})
          ${campusFilter(Prisma.sql`sf.campus_id`)}

          ORDER BY sf.staff_code, sf.id
          LIMIT 20

        `
      );

      const row = pickCandidate(rows, query.code, "teacher");

      if (!row) {
        throw new StudentError(
          404,
          "No teacher found with this teacher code"
        );
      }

      const { campus_id: _campus, ...person } = row;
      return { member_type: "staff" as const, ...person };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}


// ==========================================
// SEARCH STUDENTS / TEACHERS TO REGISTER
// ==========================================
// Restricted lookup for the Add Member form: librarians search by name
// or admission number / teacher code without access to Student or
// Teacher Management. Returns only what the form needs. Active people
// only; teachers only (no non-teaching staff); the librarian's campus
// only (people without a campus are included); one school only.

export async function searchMemberCandidates(
  actor: LibraryActor,
  query: MemberCandidateSearchInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const actorCampusId = await getActorCampusId(tx, actor);

      const campusFilter = (column: Prisma.Sql) =>
        actorCampusId
          ? Prisma.sql`AND (${column} IS NULL OR ${column} = ${actorCampusId}::uuid)`
          : Prisma.empty;

      const search = query.search
        ? `%${query.search.replace(/[\\%_]/g, "\\$&")}%`
        : null;

      const offset = (query.page - 1) * query.limit;

      if (query.member_type === "student") {

        const searchSql = search
          ? Prisma.sql`AND (
              st.admission_no ILIKE ${search}
              OR CONCAT_WS(' ', st.first_name, st.last_name) ILIKE ${search}
            )`
          : Prisma.empty;

        const from = Prisma.sql`
          FROM school_erp.students st
          WHERE st.school_id = ${actor.schoolId}::uuid
          AND st.status = 'active'
          ${searchSql}
          ${campusFilter(Prisma.sql`st.campus_id`)}
        `;

        const records = await tx.$queryRaw(
          Prisma.sql`
            SELECT
              st.id AS person_id,
              st.admission_no AS person_code,
              CONCAT_WS(' ', st.first_name, st.last_name) AS person_name,
              enr.class_name,
              enr.section_name,
              m.id AS member_id,
              m.member_code,
              m.status AS member_status
            FROM school_erp.students st
            LEFT JOIN LATERAL (
              SELECT c.name AS class_name, s.name AS section_name
              FROM school_erp.student_enrollments e
              INNER JOIN school_erp.academic_years y
                ON y.school_id = e.school_id
                AND y.id = e.academic_year_id
              INNER JOIN school_erp.classes c
                ON c.school_id = e.school_id
                AND c.id = e.class_id
              LEFT JOIN school_erp.sections s
                ON s.school_id = e.school_id
                AND s.id = e.section_id
              WHERE e.school_id = st.school_id
              AND e.student_id = st.id
              ORDER BY y.is_current DESC, y.start_date DESC
              LIMIT 1
            ) enr ON TRUE
            LEFT JOIN school_erp.library_members m
              ON m.school_id = st.school_id
              AND m.student_id = st.id
            WHERE st.school_id = ${actor.schoolId}::uuid
            AND st.status = 'active'
            ${searchSql}
            ${campusFilter(Prisma.sql`st.campus_id`)}
            ORDER BY st.first_name, st.last_name, st.admission_no, st.id
            LIMIT ${query.limit}
            OFFSET ${offset}
          `
        );

        const counts = await tx.$queryRaw<{ total: number }[]>(
          Prisma.sql`SELECT COUNT(*)::integer AS total ${from}`
        );

        const total = counts[0]?.total ?? 0;

        return {
          member_type: "student" as const,
          records,
          pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages: Math.ceil(total / query.limit),
          },
        };
      }

      const searchSql = search
        ? Prisma.sql`AND (
            sf.staff_code ILIKE ${search}
            OR CONCAT_WS(' ', sf.first_name, sf.last_name) ILIKE ${search}
          )`
        : Prisma.empty;

      const from = Prisma.sql`
        FROM school_erp.staff sf
        WHERE sf.school_id = ${actor.schoolId}::uuid
        AND sf.status = 'active'
        AND sf.staff_type = ${TEACHER_STAFF_TYPE}
        ${searchSql}
        ${campusFilter(Prisma.sql`sf.campus_id`)}
      `;

      const records = await tx.$queryRaw(
        Prisma.sql`
          SELECT
            sf.id AS person_id,
            sf.staff_code AS person_code,
            CONCAT_WS(' ', sf.first_name, sf.last_name) AS person_name,
            sf.designation,
            sf.department,
            m.id AS member_id,
            m.member_code,
            m.status AS member_status
          FROM school_erp.staff sf
          LEFT JOIN school_erp.library_members m
            ON m.school_id = sf.school_id
            AND m.staff_id = sf.id
          WHERE sf.school_id = ${actor.schoolId}::uuid
          AND sf.status = 'active'
          AND sf.staff_type = ${TEACHER_STAFF_TYPE}
          ${searchSql}
          ${campusFilter(Prisma.sql`sf.campus_id`)}
          ORDER BY sf.first_name, sf.last_name, sf.staff_code, sf.id
          LIMIT ${query.limit}
          OFFSET ${offset}
        `
      );

      const counts = await tx.$queryRaw<{ total: number }[]>(
        Prisma.sql`SELECT COUNT(*)::integer AS total ${from}`
      );

      const total = counts[0]?.total ?? 0;

      return {
        member_type: "staff" as const,
        records,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.ceil(total / query.limit),
        },
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}
