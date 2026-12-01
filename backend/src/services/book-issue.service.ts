import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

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
} from "./library-member.service";

import type {
  CreateBookIssueInput,
  ReturnBookInput,
  RenewBookInput,
  BookIssueQueryInput,
} from "../validations/book-issue.validation";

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

interface LibraryPolicy {
  circulation_student_days: number;
  circulation_staff_days: number;
  circulation_renewal_days: number;
  circulation_max_renewals: number;
  circulation_daily_fine: string;
}

const today = Prisma.sql`
  (
    CURRENT_TIMESTAMP
    AT TIME ZONE 'Asia/Kolkata'
  )::date
`;

// ==========================================
// GET LIBRARY POLICY
// ==========================================

async function getPolicy(
  tx: Prisma.TransactionClient,
  schoolId: string
): Promise<LibraryPolicy> {

  const rows = await tx.$queryRaw<LibraryPolicy[]>(
    Prisma.sql`

      SELECT

        circulation_student_days,

        circulation_staff_days,

        circulation_renewal_days,

        circulation_max_renewals,

        circulation_daily_fine::text

      FROM school_erp.library_settings

      WHERE school_id = ${schoolId}::uuid

    `
  );

  return rows[0] ?? {

    circulation_student_days: 14,

    circulation_staff_days: 30,

    circulation_renewal_days: 7,

    circulation_max_renewals: 2,

    circulation_daily_fine: "2.00",
  };
}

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
      },
    });

    if (!member.staff_id || !staff) {

      throw new StudentError(
        409,
        "Staff member is not active"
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
      GREATEST(
        COALESCE(
          i.returned_on,
          ${today}
        ) - i.due_date,
        0
      ) * i.fine_per_day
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

    f.status AS fine_status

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

  LEFT JOIN school_erp.library_book_fines f

    ON f.school_id = i.school_id

    AND f.issue_id = i.id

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

      const policy = await getPolicy(
        tx,
        actor.schoolId
      );

      const borrowingDays =
        member.member_type === "student"

          ? policy.circulation_student_days

          : policy.circulation_staff_days;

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

            ${policy.circulation_renewal_days},

            ${policy.circulation_max_renewals},

            ${policy.circulation_daily_fine}::numeric,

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
              ${today} - due_date,
              0
            ) AS overdue_days,

            (
              GREATEST(
                ${today} - due_date,
                0
              ) * fine_per_day
            )::text AS fine_amount

          FROM school_erp.library_book_issues

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${issueId}::uuid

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

              status
            )

            VALUES (

              ${actor.schoolId}::uuid,

              ${issueId}::uuid,

              ${fine.toFixed(2)}::numeric,

              0,

              'unpaid'
            )

            ON CONFLICT (
              school_id,
              issue_id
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

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      i.school_id = ${actor.schoolId}::uuid
    `,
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

        i.member_id,

        i.due_date,

        m.member_code,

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

      LIMIT 1

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Barcode not found"
    );
  }

  return rows[0];
}

// ==========================================
// 7. GET CIRCULATION POLICY
// ==========================================

export async function getCirculationPolicy(
  actor: LibraryActor
) {

  requireLibraryAccess(actor);

  return getPolicy(
    prisma,
    actor.schoolId
  );
}