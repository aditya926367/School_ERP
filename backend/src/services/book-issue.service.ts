import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  getActorCampusId,
  getLibraryPolicy,
  lateFineSql,
  memberCampusSql,
  policyJoin,
  requireMemberInCampus,
  rulesFor,
} from "./library-policy";

import { StudentError } from "./student.service";

import {
  requireLibraryAccess,
} from "./library-catalog.service";

import type {
  LibraryActor,
} from "./library-catalog.service";

import {
  requireBook,
  requireBookCopy,
} from "./book.service";

import {
  requireLibraryMember,
  countOpenBookIssues,
  TEACHER_STAFF_TYPE,
  NON_TEACHER_MEMBER_MESSAGE,
} from "./library-member.service";

import type {
  CreateBookIssueInput,
  ReturnBookInput,
  RenewBookInput,
  BookIssueQueryInput,
} from "../validations/library/book-issue.validation";

// ==========================================
// TYPES
// ==========================================

interface IssueRecord {
  id: string;
  school_id: string;
  copy_id: string;
  member_id: string;
  issued_on: Date;
  due_date: Date;
  returned_on: Date | null;
  status: string;
  renewal_count: number;
  renewal_days: number;
  max_renewals: number;
  fine_per_day: Prisma.Decimal;
}



const today = Prisma.sql`
  (
    CURRENT_TIMESTAMP
    AT TIME ZONE 'Asia/Kolkata'
  )::date
`;

// ==========================================
// REQUIRE BOOK ISSUE
// ==========================================

export async function requireBookIssue(
  tx: Prisma.TransactionClient,
  schoolId: string,
  issueId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<IssueRecord[]>(
    Prisma.sql`

      SELECT *

      FROM school_erp.library_book_issues

      WHERE school_id = ${schoolId}::uuid

      AND id = ${issueId}::uuid

      ${lock
        ? Prisma.sql`FOR UPDATE`
        : Prisma.empty}

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Book issue record not found"
    );
  }

  return rows[0];
}

// ==========================================
// FIND BOOK ID FROM COPY
// ==========================================

async function findBookId(
  tx: Prisma.TransactionClient,
  schoolId: string,
  copyId: string
) {

  const rows = await tx.$queryRaw<
    { book_id: string }[]
  >(
    Prisma.sql`

      SELECT book_id

      FROM school_erp.library_book_copies

      WHERE school_id = ${schoolId}::uuid

      AND id = ${copyId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Book copy not found"
    );
  }

  return rows[0].book_id;
}

// ==========================================
// CHECK ACTIVE MEMBER AND PERSON
// ==========================================

async function validateActiveMember(
  tx: Prisma.TransactionClient,
  schoolId: string,
  memberId: string
) {

  const member = await requireLibraryMember(
    tx,
    schoolId,
    memberId,
    true
  );

  if (member.status !== "active") {

    throw new StudentError(
      409,
      "Library membership is not active"
    );
  }

  if (member.member_type === "student") {

    const student = await tx.students.findFirst({

      where: {
        school_id: schoolId,
        id: member.student_id ?? undefined,
        status: "active",
      },

      select: {
        id: true,
      },
    });

    if (!member.student_id || !student) {

      throw new StudentError(
        409,
        "Student is not active"
      );
    }

  } else if (member.member_type === "staff") {

    const staff = await tx.staff.findFirst({

      where: {
        school_id: schoolId,
        id: member.staff_id ?? undefined,
        status: "active",
      },

      select: {
        id: true,
        staff_type: true,
      },
    });

    if (!member.staff_id || !staff) {

      throw new StudentError(
        409,
        "Teacher is not active"
      );
    }

    // Issue and renewal are for teachers only. Existing loans of a
    // non-teaching staff membership can still be returned and fined.
    if (staff.staff_type !== TEACHER_STAFF_TYPE) {

      throw new StudentError(
        409,
        NON_TEACHER_MEMBER_MESSAGE
      );
    }

  } else {

    throw new StudentError(
      409,
      "Invalid library membership type"
    );
  }

  return member;
}

// ==========================================
// CHECK OVERDUE BOOKS
// ==========================================

async function checkOverdueBooks(
  tx: Prisma.TransactionClient,
  schoolId: string,
  memberId: string
) {

  const rows = await tx.$queryRaw<
    { id: string }[]
  >(
    Prisma.sql`

      SELECT id

      FROM school_erp.library_book_issues

      WHERE school_id = ${schoolId}::uuid

      AND member_id = ${memberId}::uuid

      AND returned_on IS NULL

      AND due_date < ${today}

      LIMIT 1

    `
  );

  if (rows.length) {

    throw new StudentError(
      409,
      "Member has overdue books"
    );
  }
}

// ==========================================
// CHECK OUTSTANDING FINES
// ==========================================

async function checkOutstandingFines(
  tx: Prisma.TransactionClient,
  schoolId: string,
  memberId: string
) {

  const rows = await tx.$queryRaw<
    { outstanding: string }[]
  >(
    Prisma.sql`

      SELECT

        COALESCE(

          SUM(
            GREATEST(
              f.amount - f.paid_amount,
              0
            )
          ),

          0

        )::text AS outstanding

      FROM school_erp.library_book_fines f

      JOIN school_erp.library_book_issues i

        ON i.school_id = f.school_id

        AND i.id = f.issue_id

      WHERE i.school_id = ${schoolId}::uuid

      AND i.member_id = ${memberId}::uuid

      AND f.status IN (
        'unpaid',
        'partially_paid'
      )

    `
  );

  const outstanding = new Prisma.Decimal(
    rows[0]?.outstanding ?? "0"
  );

  if (outstanding.gt(0)) {

    throw new StudentError(
      409,
      "Clear outstanding library fines before borrowing or renewal"
    );
  }
}

// ==========================================
// COMMON ISSUE DETAILS QUERY
// ==========================================

const issueDetailsQuery = Prisma.sql`

  SELECT

    i.*,

    b.id AS book_id,

    b.title AS book_title,

    b.accession_code,

    b.isbn,

    c.barcode,

    c.copy_status,

    m.member_code,

    m.member_type,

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

      WHEN i.returned_on IS NULL

        AND i.due_date < ${today}

      THEN 'overdue'

      ELSE i.status

    END AS display_status,

    GREATEST(

      COALESCE(
        i.returned_on,
        ${today}
      ) - i.due_date,

      0

    ) AS overdue_days,

    (
      CASE
        -- Returned: the fine created at return is final.
        WHEN i.returned_on IS NOT NULL
        THEN COALESCE(f.amount, 0)
        -- Still out: estimate with grace days and maximum fine.
        ELSE ${lateFineSql(
          Prisma.sql`${today}`,
          Prisma.sql`i.due_date`,
          Prisma.sql`i.fine_per_day`
        )}
      END
    )::text AS calculated_late_fine,

    f.id AS fine_id,

    COALESCE(
      f.amount,
      0
    )::text AS fine_amount,

    COALESCE(
      f.paid_amount,
      0
    )::text AS fine_paid_amount,

    CASE

      WHEN f.status = 'waived'

      THEN '0'

      ELSE GREATEST(
        COALESCE(f.amount, 0)
          - COALESCE(f.paid_amount, 0),
        0
      )::text

    END AS fine_balance,

    f.status AS fine_status,
    pf.id AS penalty_fine_id,
    pf.fine_type AS penalty_type,
    pf.amount::text AS penalty_amount,
    pf.status AS penalty_status
  FROM school_erp.library_book_issues i

  JOIN school_erp.library_book_copies c

    ON c.school_id = i.school_id

    AND c.id = i.copy_id

  JOIN school_erp.library_books b

    ON b.school_id = c.school_id

    AND b.id = c.book_id

  JOIN school_erp.library_members m

    ON m.school_id = i.school_id

    AND m.id = i.member_id

  LEFT JOIN school_erp.students st

    ON st.school_id = m.school_id

    AND st.id = m.student_id

  LEFT JOIN school_erp.staff sf

    ON sf.school_id = m.school_id

    AND sf.id = m.staff_id

  -- Overdue fine of the issue (one per issue).
  LEFT JOIN school_erp.library_book_fines f
    ON f.school_id = i.school_id
    AND f.issue_id = i.id
    AND f.fine_type = 'overdue'

  -- Damage or loss charge of the issue (at most one: it follows the
  -- return condition).
  LEFT JOIN school_erp.library_book_fines pf
    ON pf.school_id = i.school_id
    AND pf.issue_id = i.id
    AND pf.fine_type IN ('damage', 'loss')

  ${policyJoin(Prisma.sql`i.school_id`)}

`;

// ==========================================
// READ ISSUE DETAILS
// ==========================================

async function readIssueDetails(
  tx: Prisma.TransactionClient,
  schoolId: string,
  issueId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      ${issueDetailsQuery}

      WHERE i.school_id = ${schoolId}::uuid

      AND i.id = ${issueId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Book issue not found"
    );
  }

  return rows[0];
}

// ==========================================
// 1. ISSUE BOOK
// ==========================================

export async function issueBook(
  actor: LibraryActor,
  data: CreateBookIssueInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await requireMemberInCampus(tx, actor, data.member_id);


      const bookId = await findBookId(
        tx,
        actor.schoolId,
        data.copy_id
      );

      // Lock book first, then copy, then member.

      const book = await requireBook(
        tx,
        actor.schoolId,
        bookId,
        true
      );

      const copy = await requireBookCopy(
        tx,
        actor.schoolId,
        bookId,
        data.copy_id,
        true
      );

      const member = await validateActiveMember(
        tx,
        actor.schoolId,
        data.member_id
      );

      if (book.status !== "active") {

        throw new StudentError(
          409,
          "Book is inactive"
        );
      }

      if (copy.copy_status !== "available") {

        throw new StudentError(
          409,
          "Book copy is not available"
        );
      }

      const borrowed = await countOpenBookIssues(
        tx,
        actor.schoolId,
        data.member_id
      );

      if (borrowed >= member.borrowing_limit) {

        throw new StudentError(
          409,
          "Member has reached the borrowing limit"
        );
      }

      await checkOverdueBooks(
        tx,
        actor.schoolId,
        data.member_id
      );

      await checkOutstandingFines(
        tx,
        actor.schoolId,
        data.member_id
      );

      const policy = await getLibraryPolicy(
        tx,
        actor.schoolId
      );

      // Loan days and renewal limit follow the member type
      // (Library Setup: students / staff).
      const rules = rulesFor(
        policy,
        member.member_type === "student"
          ? "student"
          : "staff"
      );

      const borrowingDays = rules.loan_days;

      const rows = await tx.$queryRaw<
        IssueRecord[]
      >(
        Prisma.sql`

          INSERT INTO school_erp.library_book_issues (

            school_id,

            copy_id,

            member_id,

            issued_on,

            due_date,

            original_due_date,

            renewal_days,

            max_renewals,

            fine_per_day,

            issued_by_user_id,

            issue_remarks,

            status
          )

          VALUES (

            ${actor.schoolId}::uuid,

            ${data.copy_id}::uuid,

            ${data.member_id}::uuid,

            ${today},

            ${today} + ${borrowingDays}::integer,

            ${today} + ${borrowingDays}::integer,

            ${policy.renewal_days},
            ${rules.max_renewals},
            ${policy.fine_per_day}::numeric,

            ${actor.userId}::uuid,

            ${data.remarks ?? null},

            'issued'
          )

          ON CONFLICT DO NOTHING

          RETURNING *

        `
      );

      if (!rows[0]) {

        throw new StudentError(
          409,
          "Book copy already has an active issue"
        );
      }

      const updated = await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_copies

          SET

            copy_status = 'issued',

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${data.copy_id}::uuid

          AND copy_status = 'available'

        `
      );

      if (updated !== 1) {

        throw new StudentError(
          409,
          "Book copy availability changed"
        );
      }

      return readIssueDetails(
        tx,
        actor.schoolId,
        rows[0].id
      );
    },

    {
      isolationLevel: "Serializable",
      timeout: 30000,
    }
  );
}

// ==========================================
// 2. RETURN BOOK
// ==========================================

export async function returnBook(
  actor: LibraryActor,
  issueId: string,
  data: ReturnBookInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const existing = await requireBookIssue(
        tx,
        actor.schoolId,
        issueId
      );

      await requireMemberInCampus(tx, actor, existing.member_id);


      const bookId = await findBookId(
        tx,
        actor.schoolId,
        existing.copy_id
      );

      await requireBook(
        tx,
        actor.schoolId,
        bookId,
        true
      );

      const copy = await requireBookCopy(
        tx,
        actor.schoolId,
        bookId,
        existing.copy_id,
        true
      );

      await requireLibraryMember(
        tx,
        actor.schoolId,
        existing.member_id,
        true
      );

      const issue = await requireBookIssue(
        tx,
        actor.schoolId,
        issueId,
        true
      );

      if (
        issue.returned_on !== null ||
        issue.status !== "issued"
      ) {

        throw new StudentError(
          409,
          "Book issue is already closed"
        );
      }

      if (copy.copy_status !== "issued") {

        throw new StudentError(
          409,
          "Book inventory status is inconsistent"
        );
      }

      const fineRows = await tx.$queryRaw<
        {
          overdue_days: number;
          fine_amount: string;
        }[]
      >(
        Prisma.sql`

          SELECT
            GREATEST(
              ${today} - i.due_date,
              0
            ) AS overdue_days,
            -- Grace days and maximum fine from Library Setup.
            ${lateFineSql(
              Prisma.sql`${today}`,
              Prisma.sql`i.due_date`,
              Prisma.sql`i.fine_per_day`
            )}::text AS fine_amount
          FROM school_erp.library_book_issues i
          ${policyJoin(Prisma.sql`i.school_id`)}
          WHERE i.school_id = ${actor.schoolId}::uuid
          AND i.id = ${issueId}::uuid

        `
      );

      const fine = new Prisma.Decimal(
        fineRows[0]?.fine_amount ?? "0"
      );

      // Close the issue.

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_issues

          SET

            returned_on = ${today},

            status = 'returned',

            return_condition =
              ${data.return_condition},

            return_remarks =
              ${data.remarks ?? null},

            returned_by_user_id =
              ${actor.userId}::uuid,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${issueId}::uuid

        `
      );

      // Update physical copy status.

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_copies

          SET

            copy_status =
              ${data.return_condition},

            condition_notes =
              COALESCE(
                ${data.remarks ?? null}::text,
                condition_notes
              ),

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${issue.copy_id}::uuid

        `
      );

      // Automatically generate overdue fine.

      if (fine.gt(0)) {

        const inserted = await tx.$executeRaw(
          Prisma.sql`

            INSERT INTO school_erp.library_book_fines (

              school_id,

              issue_id,

              amount,

              paid_amount,
              status,
              fine_type
            )
            VALUES (
              ${actor.schoolId}::uuid,
              ${issueId}::uuid,
              ${fine.toFixed(2)}::numeric,
              0,
              'unpaid',
              'overdue'
            )

            ON CONFLICT (
              school_id,
              issue_id,
              fine_type
            )

            DO NOTHING

          `
        );

        if (inserted !== 1) {

          throw new StudentError(
            409,
            "An existing fine must be reconciled before closing this issue"
          );
        }
      }

      return readIssueDetails(
        tx,
        actor.schoolId,
        issueId
      );
    },

    {
      isolationLevel: "Serializable",
      timeout: 30000,
    }
  );
}

// ==========================================
// 3. RENEW BOOK
// ==========================================

export async function renewBook(
  actor: LibraryActor,
  issueId: string,
  data: RenewBookInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const existing = await requireBookIssue(
        tx,
        actor.schoolId,
        issueId
      );

      await requireMemberInCampus(tx, actor, existing.member_id);


      const bookId = await findBookId(
        tx,
        actor.schoolId,
        existing.copy_id
      );

      const book = await requireBook(
        tx,
        actor.schoolId,
        bookId,
        true
      );

      const copy = await requireBookCopy(
        tx,
        actor.schoolId,
        bookId,
        existing.copy_id,
        true
      );

      await validateActiveMember(
        tx,
        actor.schoolId,
        existing.member_id
      );

      const issue = await requireBookIssue(
        tx,
        actor.schoolId,
        issueId,
        true
      );

      if (
        issue.returned_on !== null ||
        issue.status !== "issued"
      ) {

        throw new StudentError(
          409,
          "Closed issues cannot be renewed"
        );
      }

      if (
        book.status !== "active" ||
        copy.copy_status !== "issued"
      ) {

        throw new StudentError(
          409,
          "Book is not eligible for renewal"
        );
      }

      if (
        issue.renewal_count !==
        data.expected_renewal_count
      ) {

        throw new StudentError(
          409,
          "Renewal count changed. Refresh the issue details."
        );
      }

      if (
        issue.renewal_count >= issue.max_renewals
      ) {

        throw new StudentError(
          409,
          "Maximum renewals reached"
        );
      }

      await checkOverdueBooks(
        tx,
        actor.schoolId,
        issue.member_id
      );

      await checkOutstandingFines(
        tx,
        actor.schoolId,
        issue.member_id
      );

      const updated = await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_issues

          SET

            due_date =
              due_date + renewal_days,

            renewal_count =
              renewal_count + 1,

            last_renewed_at =
              CURRENT_TIMESTAMP,

            renewed_by_user_id =
              ${actor.userId}::uuid,

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${issueId}::uuid

          AND returned_on IS NULL

          AND due_date >= ${today}

          AND renewal_count =
            ${data.expected_renewal_count}

        `
      );

      if (updated !== 1) {

        throw new StudentError(
          409,
          "Book is no longer eligible for renewal"
        );
      }

      return readIssueDetails(
        tx,
        actor.schoolId,
        issueId
      );
    },

    {
      isolationLevel: "Serializable",
      timeout: 30000,
    }
  );
}

// ==========================================
// 4. GET ALL BOOK ISSUES
// ==========================================

export async function getBookIssues(
  actor: LibraryActor,
  filters: BookIssueQueryInput
) {

  requireLibraryAccess(actor);

  const campusId = await getActorCampusId(prisma, actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      i.school_id = ${actor.schoolId}::uuid
    `,

    memberCampusSql("m", campusId),
  ];

  if (filters.member_id) {

    conditions.push(
      Prisma.sql`
        i.member_id =
          ${filters.member_id}::uuid
      `
    );
  }

  if (filters.copy_id) {

    conditions.push(
      Prisma.sql`
        i.copy_id =
          ${filters.copy_id}::uuid
      `
    );
  }

  if (filters.book_id) {

    conditions.push(
      Prisma.sql`
        b.id = ${filters.book_id}::uuid
      `
    );
  }

  if (filters.from_date) {

    conditions.push(
      Prisma.sql`
        i.issued_on >=
          ${filters.from_date}::date
      `
    );
  }

  if (filters.to_date) {

    conditions.push(
      Prisma.sql`
        i.issued_on <=
          ${filters.to_date}::date
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (

          b.title ILIKE ${search}

          OR b.accession_code ILIKE ${search}

          OR c.barcode ILIKE ${search}

          OR m.member_code ILIKE ${search}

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

  if (filters.status === "issued") {

    conditions.push(
      Prisma.sql`
        i.returned_on IS NULL
      `
    );
  }

  if (filters.status === "returned") {

    conditions.push(
      Prisma.sql`
        i.returned_on IS NOT NULL
      `
    );
  }

  if (filters.status === "overdue") {

    conditions.push(
      Prisma.sql`

        i.returned_on IS NULL

        AND i.due_date < ${today}

      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH issues AS (

      ${issueDetailsQuery}

      WHERE ${where}
    )

  `;

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM issues

          ORDER BY

            CASE
              WHEN display_status = 'overdue'
              THEN 0
              ELSE 1
            END,

            issued_on DESC,

            id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          currently_issued: number;
          returned: number;
          overdue: number;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COUNT(*) FILTER (
              WHERE returned_on IS NULL
            )::integer AS currently_issued,

            COUNT(*) FILTER (
              WHERE returned_on IS NOT NULL
            )::integer AS returned,

            COUNT(*) FILTER (
              WHERE display_status = 'overdue'
            )::integer AS overdue

          FROM issues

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
// 5. GET ISSUE DETAILS
// ==========================================

export async function getBookIssueById(
  actor: LibraryActor,
  issueId: string
) {

  requireLibraryAccess(actor);

  const issue = await requireBookIssue(
    prisma,
    actor.schoolId,
    issueId
  );

  await requireMemberInCampus(prisma, actor, issue.member_id);

  return readIssueDetails(
    prisma,
    actor.schoolId,
    issueId
  );
}

// ==========================================
// 6. LOOKUP BOOK BY BARCODE
// ==========================================

export async function getCopyByBarcode(
  actor: LibraryActor,
  barcode: string
) {

  requireLibraryAccess(actor);

  // Copy and availability are school-wide; the borrower is shown only to
  // users of the borrower's campus.
  const campusId = await getActorCampusId(prisma, actor);
  const borrowerVisible = memberCampusSql("m", campusId);


  const rows = await prisma.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      SELECT

        c.id AS copy_id,

        c.book_id,

        c.barcode,

        c.copy_status,

        c.condition_notes,

        b.title,

        b.accession_code,

        b.isbn,

        b.shelf_location,

        b.status AS book_status,

        i.id AS active_issue_id,

        CASE WHEN ${borrowerVisible} THEN i.member_id END AS member_id,

        i.due_date,

        CASE WHEN ${borrowerVisible} THEN m.member_code END AS member_code,

        (
          b.status = 'active'

          AND c.copy_status = 'available'

          AND i.id IS NULL

        ) AS can_issue

      FROM school_erp.library_book_copies c

      JOIN school_erp.library_books b

        ON b.school_id = c.school_id

        AND b.id = c.book_id

      LEFT JOIN school_erp.library_book_issues i

        ON i.school_id = c.school_id

        AND i.copy_id = c.id

        AND i.returned_on IS NULL

      LEFT JOIN school_erp.library_members m

        ON m.school_id = i.school_id

        AND m.id = i.member_id

      WHERE c.school_id = ${actor.schoolId}::uuid
      AND LOWER(c.barcode) =
        LOWER(${barcode})
      ORDER BY c.barcode, c.id
      LIMIT 20
    `
  );

  // Exact match first; a case-insensitive match only when it is the only one.
  const exact = rows.filter((r) => r.barcode === barcode);
  const match = exact.length === 1
    ? exact[0]
    : rows.length === 1
      ? rows[0]
      : undefined;

  if (!match && rows.length > 1) {
    throw new StudentError(
      409,
      "More than one copy matches this copy code with different letter case. Type the copy code exactly."
    );
  }

  if (!match) {
    throw new StudentError(
      404,
      "Copy code not found"
    );
  }

  return match;
}

// ==========================================
// 7. GET CIRCULATION POLICY
// ==========================================

export async function getCirculationPolicy(
  actor: LibraryActor
) {

  requireLibraryAccess(actor);

  const policy = await getLibraryPolicy(
    prisma,
    actor.schoolId
  );

  return {
    ...policy,
    // Older field names, kept for existing clients.
    circulation_student_days: policy.student_loan_days,
    circulation_staff_days: policy.staff_loan_days,
    circulation_renewal_days: policy.renewal_days,
    circulation_max_renewals: Math.max(
      policy.student_max_renewals,
      policy.staff_max_renewals
    ),
    circulation_daily_fine: policy.fine_per_day,
  };
}
