import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  lockLibraryCodes,
  nextBookCode,
  nextBookCodes,
  nextCopyCodes,
} from "./library-codes";

import { StudentError } from "./student.service";

import {
  requireLibraryAccess,
} from "./library-catalog.service";

import type {
  LibraryActor,
} from "./library-catalog.service";

import type {
  CreateBookInput,
  UpdateBookInput,
  CreateBookCopyInput,
  BulkBookCopiesInput,
  UpdateBookCopyInput,
  UpdateCopyStatusInput,
  BookQueryInput,
  BookCopyQueryInput,
  ImportBooksInput,
} from "../validations/library/book.validation";

// ==========================================
// TYPES
// ==========================================

interface BookRecord {
  id: string;
  school_id: string;
  accession_code: string;
  title: string;
  status: string;
  category_id: string | null;
}

interface CopyRecord {
  id: string;
  school_id: string;
  book_id: string;
  barcode: string;
  copy_status: string;
}

// ==========================================
// VALIDATE DATES
// ==========================================

function validateAcquiredDate(
  date?: string | null
) {
  if (!date) return;

  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const get = (type: string) =>
    parts.find(
      (part) => part.type === type
    )?.value;

  const today =
    `${get("year")}-${get("month")}-${get("day")}`;

  if (date > today) {
    throw new StudentError(
      400,
      "Acquired date cannot be in the future"
    );
  }
}

// ==========================================
// REQUIRE BOOK
// ==========================================

export async function requireBook(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bookId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<BookRecord[]>(
    Prisma.sql`

      SELECT *

      FROM school_erp.library_books

      WHERE school_id = ${schoolId}::uuid

      AND id = ${bookId}::uuid

      ${lock
        ? Prisma.sql`FOR UPDATE`
        : Prisma.empty}

    `
  );

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Book not found"
    );
  }

  return rows[0];
}

// ==========================================
// REQUIRE COPY
// ==========================================

export async function requireBookCopy(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bookId: string,
  copyId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<CopyRecord[]>(
    Prisma.sql`

      SELECT *

      FROM school_erp.library_book_copies

      WHERE school_id = ${schoolId}::uuid

      AND book_id = ${bookId}::uuid

      AND id = ${copyId}::uuid

      ${lock
        ? Prisma.sql`FOR UPDATE`
        : Prisma.empty}

    `
  );

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Book copy not found"
    );
  }

  return rows[0];
}

// ==========================================
// VALIDATE CATALOG RELATIONSHIPS
// ==========================================

async function validateCatalog(
  tx: Prisma.TransactionClient,
  schoolId: string,
  data: {
    category_id?: string | null;
    publisher_id?: string | null;
    author_ids?: string[];
  }
) {

  if (data.category_id) {

    const rows = await tx.$queryRaw<
      { id: string }[]
    >(
      Prisma.sql`

        SELECT id

        FROM school_erp.library_categories

        WHERE school_id = ${schoolId}::uuid

        AND id = ${data.category_id}::uuid

        AND status = 'active'

        FOR SHARE

      `
    );

    if (!rows.length) {
      throw new StudentError(
        400,
        "Active category not found"
      );
    }
  }

  if (data.publisher_id) {

    const rows = await tx.$queryRaw<
      { id: string }[]
    >(
      Prisma.sql`

        SELECT id

        FROM school_erp.library_publishers

        WHERE school_id = ${schoolId}::uuid

        AND id = ${data.publisher_id}::uuid

        FOR SHARE

      `
    );

    if (!rows.length) {
      throw new StudentError(
        400,
        "Publisher not found"
      );
    }
  }

  if (data.author_ids?.length) {

    const ids = data.author_ids.map(
      (id) => Prisma.sql`${id}::uuid`
    );

    const rows = await tx.$queryRaw<
      { id: string }[]
    >(
      Prisma.sql`

        SELECT id

        FROM school_erp.library_authors

        WHERE school_id = ${schoolId}::uuid

        AND id IN (${Prisma.join(ids)})

        ORDER BY id

        FOR SHARE

      `
    );

    if (rows.length !== data.author_ids.length) {

      throw new StudentError(
        400,
        "One or more authors are invalid"
      );
    }
  }
}

// ==========================================
// UPDATE BOOK-AUTHOR RELATIONSHIPS
// ==========================================

async function replaceAuthors(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bookId: string,
  authorIds: string[]
) {

  await tx.$executeRaw(
    Prisma.sql`

      DELETE FROM school_erp.library_book_authors

      WHERE school_id = ${schoolId}::uuid

      AND book_id = ${bookId}::uuid

    `
  );

  for (const authorId of authorIds) {

    await tx.$executeRaw(
      Prisma.sql`

        INSERT INTO school_erp.library_book_authors (
          school_id,
          book_id,
          author_id
        )

        VALUES (
          ${schoolId}::uuid,
          ${bookId}::uuid,
          ${authorId}::uuid
        )

      `
    );
  }
}

// ==========================================
// SHARED BOOK DETAILS QUERY
// ==========================================

const bookDetailsQuery = Prisma.sql`

  SELECT

    b.*,

    c.name AS category_name,

    p.name AS publisher_name,

    COALESCE(
      authors.records,
      '[]'::jsonb
    ) AS authors,

    copies.total_copies,

    copies.available_copies,

    copies.issued_copies,

    copies.damaged_copies,

    copies.lost_copies,

    copies.withdrawn_copies

  FROM school_erp.library_books b

  LEFT JOIN school_erp.library_categories c

    ON c.school_id = b.school_id

    AND c.id = b.category_id

  LEFT JOIN school_erp.library_publishers p

    ON p.school_id = b.school_id

    AND p.id = b.publisher_id

  LEFT JOIN LATERAL (

    SELECT JSONB_AGG(

      JSONB_BUILD_OBJECT(
        'id', a.id,
        'name', a.name
      )

      ORDER BY a.name, a.id

    ) AS records

    FROM school_erp.library_book_authors ba

    INNER JOIN school_erp.library_authors a

      ON a.school_id = ba.school_id

      AND a.id = ba.author_id

    WHERE ba.school_id = b.school_id

    AND ba.book_id = b.id

  ) authors ON TRUE

  LEFT JOIN LATERAL (

    SELECT

      COUNT(*)::integer
        AS total_copies,

      COUNT(*) FILTER (
        WHERE copy_status = 'available'
      )::integer AS available_copies,

      COUNT(*) FILTER (
        WHERE copy_status = 'issued'
      )::integer AS issued_copies,

      COUNT(*) FILTER (
        WHERE copy_status = 'damaged'
      )::integer AS damaged_copies,

      COUNT(*) FILTER (
        WHERE copy_status = 'lost'
      )::integer AS lost_copies,

      COUNT(*) FILTER (
        WHERE copy_status = 'withdrawn'
      )::integer AS withdrawn_copies

    FROM school_erp.library_book_copies bc

    WHERE bc.school_id = b.school_id

    AND bc.book_id = b.id

  ) copies ON TRUE

`;

// ==========================================
// GET BOOK DETAILS
// ==========================================

async function readBookDetails(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bookId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      ${bookDetailsQuery}

      WHERE b.school_id = ${schoolId}::uuid

      AND b.id = ${bookId}::uuid

    `
  );

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Book not found"
    );
  }

  return rows[0];
}

// ==========================================
// 1. CREATE BOOK
// ==========================================

// Insert one book with its authors (shared by create and bulk import).
async function insertBook(
  tx: Prisma.TransactionClient,
  schoolId: string,
  data: Omit<CreateBookInput, "copies">
): Promise<{ id: string; accession_code: string }> {

  await validateCatalog(
    tx,
    schoolId,
    data
  );

  // Book code: as typed, or the next automatic code (BK0001, ...).
  const accessionCode =
    data.accession_code || await nextBookCode(tx, schoolId);

  const rows = await tx.$queryRaw<
    BookRecord[]
  >(
    Prisma.sql`

      INSERT INTO school_erp.library_books (

        school_id,
        accession_code,
        title,
        isbn,
        category_id,
        publisher_id,
        edition,
        publication_year,
        language,
        shelf_location,
        description,
        status
      )

      VALUES (

        ${schoolId}::uuid,
        ${accessionCode},
        ${data.title},

        ${data.isbn ?? null},

        ${data.category_id ?? null}::uuid,

        ${data.publisher_id ?? null}::uuid,

        ${data.edition ?? null},

        ${data.publication_year ?? null}::smallint,

        ${data.language ?? null},

        ${data.shelf_location ?? null},

        ${data.description ?? null},

        'active'
      )

      ON CONFLICT DO NOTHING

      RETURNING *

    `
  );

  if (!rows[0]) {
    throw new StudentError(
      409,
      "Book code already exists"
    );
  }

  await replaceAuthors(
    tx,
    schoolId,
    rows[0].id,
    data.author_ids
  );

  return {
    id: rows[0].id,
    accession_code: rows[0].accession_code,
  };
}

// Creates `count` available copies of a book with the next copy codes
// (BK0001-001, ...). The code is stored as the copy barcode.
async function insertGeneratedCopies(
  tx: Prisma.TransactionClient,
  schoolId: string,
  book: { id: string; accession_code: string },
  count: number,
  details: Omit<CreateBookCopyInput, "barcode"> = {}
) {

  const codes = await nextCopyCodes(
    tx,
    schoolId,
    book.accession_code,
    count
  );

  const copies: CopyRecord[] = [];

  for (const barcode of codes) {
    copies.push(
      await insertCopy(
        tx,
        schoolId,
        book.id,
        {
          barcode,
          acquired_on: details.acquired_on ?? null,
          purchase_price: details.purchase_price ?? null,
          condition_notes: details.condition_notes ?? null,
        }
      )
    );
  }

  return copies;
}

export async function createBook(
  actor: LibraryActor,
  data: CreateBookInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      // Lock order: library code lock first (see library-codes.ts).
      await lockLibraryCodes(tx, actor.schoolId);

      const { copies = 0, ...bookData } = data;

      const book = await insertBook(tx, actor.schoolId, bookData);

      // Book and its first copies are saved together or not at all.
      await insertGeneratedCopies(tx, actor.schoolId, book, copies);

      return readBookDetails(
        tx,
        actor.schoolId,
        book.id
      );
    },

    {
      // READ COMMITTED + the library code lock: see library-codes.ts.
      isolationLevel: "ReadCommitted",
      timeout: 60000,
    }
  );
}

// ==========================================
// 2. GET BOOK LIST
// ==========================================

export async function getBooks(
  actor: LibraryActor,
  filters: BookQueryInput
) {

  requireLibraryAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      b.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (filters.category_id) {
    conditions.push(
      Prisma.sql`
        b.category_id =
          ${filters.category_id}::uuid
      `
    );
  }

  if (filters.publisher_id) {
    conditions.push(
      Prisma.sql`
        b.publisher_id =
          ${filters.publisher_id}::uuid
      `
    );
  }

  if (filters.author_id) {
    conditions.push(
      Prisma.sql`

        EXISTS (

          SELECT 1

          FROM school_erp.library_book_authors ba

          WHERE ba.school_id = b.school_id

          AND ba.book_id = b.id

          AND ba.author_id =
            ${filters.author_id}::uuid
        )

      `
    );
  }

  if (filters.status) {
    conditions.push(
      Prisma.sql`
        b.status = ${filters.status}
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (
          b.title ILIKE ${search}

          OR b.isbn ILIKE ${search}

          OR b.accession_code ILIKE ${search}

          OR EXISTS (

            SELECT 1

            FROM school_erp.library_book_authors ba

            JOIN school_erp.library_authors a

              ON a.school_id = ba.school_id

              AND a.id = ba.author_id

            WHERE ba.school_id = b.school_id

            AND ba.book_id = b.id

            AND a.name ILIKE ${search}
          )
        )

      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const availabilityFilter =
    filters.availability === "available"

      ? Prisma.sql`
          WHERE status = 'active'
          AND available_copies > 0
        `

      : filters.availability === "unavailable"

        ? Prisma.sql`
            WHERE status <> 'active'
            OR available_copies = 0
          `

        : Prisma.empty;

  const baseQuery = Prisma.sql`

    WITH books AS (

      ${bookDetailsQuery}

      WHERE ${where}
    ),

    filtered_books AS (

      SELECT *

      FROM books

      ${availabilityFilter}
    )

  `;

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      const books = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM filtered_books

          ORDER BY LOWER(title), id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          total_copies: number;
          available_copies: number;
          issued_copies: number;
          damaged_copies: number;
          lost_copies: number;
          withdrawn_copies: number;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COALESCE(
              SUM(total_copies), 0
            )::integer AS total_copies,

            COALESCE(
              SUM(available_copies), 0
            )::integer AS available_copies,

            COALESCE(
              SUM(issued_copies), 0
            )::integer AS issued_copies,

            COALESCE(
              SUM(damaged_copies), 0
            )::integer AS damaged_copies,

            COALESCE(
              SUM(lost_copies), 0
            )::integer AS lost_copies,

            COALESCE(
              SUM(withdrawn_copies), 0
            )::integer AS withdrawn_copies

          FROM filtered_books

        `
      );

      const summary = summaries[0]!;

      return {

        books,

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
// 3. GET BOOK BY ID
// ==========================================

export async function getBookById(
  actor: LibraryActor,
  bookId: string
) {

  requireLibraryAccess(actor);

  return readBookDetails(
    prisma,
    actor.schoolId,
    bookId
  );
}

// ==========================================
// 4. UPDATE BOOK
// ==========================================

export async function updateBook(
  actor: LibraryActor,
  bookId: string,
  data: UpdateBookInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      const current = await requireBook(
        tx,
        actor.schoolId,
        bookId,
        true
      );

      // A book keeps its category when that category is later deactivated:
      // re-sending the same category is allowed; a change needs an active one.
      await validateCatalog(
        tx,
        actor.schoolId,
        {
          ...data,
          category_id:
            data.category_id === current.category_id
              ? undefined
              : data.category_id,
        }
      );

      const updates: Prisma.Sql[] = [

        Prisma.sql`
          updated_at = CURRENT_TIMESTAMP
        `,
      ];

      if (data.title !== undefined) {
        updates.push(
          Prisma.sql`title = ${data.title}`
        );
      }

      if (data.isbn !== undefined) {
        updates.push(
          Prisma.sql`isbn = ${data.isbn}`
        );
      }

      if (data.category_id !== undefined) {
        updates.push(
          Prisma.sql`
            category_id =
              ${data.category_id}::uuid
          `
        );
      }

      if (data.publisher_id !== undefined) {
        updates.push(
          Prisma.sql`
            publisher_id =
              ${data.publisher_id}::uuid
          `
        );
      }

      if (data.edition !== undefined) {
        updates.push(
          Prisma.sql`edition = ${data.edition}`
        );
      }

      if (data.publication_year !== undefined) {
        updates.push(
          Prisma.sql`
            publication_year =
              ${data.publication_year}::smallint
          `
        );
      }

      if (data.language !== undefined) {
        updates.push(
          Prisma.sql`language = ${data.language}`
        );
      }

      if (data.shelf_location !== undefined) {
        updates.push(
          Prisma.sql`
            shelf_location = ${data.shelf_location}
          `
        );
      }

      if (data.description !== undefined) {
        updates.push(
          Prisma.sql`
            description = ${data.description}
          `
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_books

          SET ${Prisma.join(updates, ", ")}

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${bookId}::uuid

        `
      );

      if (data.author_ids !== undefined) {

        await replaceAuthors(
          tx,
          actor.schoolId,
          bookId,
          data.author_ids
        );
      }

      return readBookDetails(
        tx,
        actor.schoolId,
        bookId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// CHECK OPEN BOOK ISSUES
// ==========================================

async function hasOpenIssues(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bookId: string,
  copyId?: string
) {

  const copyFilter = copyId

    ? Prisma.sql`
        AND c.id = ${copyId}::uuid
      `

    : Prisma.empty;

  const rows = await tx.$queryRaw<
    { id: string }[]
  >(
    Prisma.sql`

      SELECT c.id

      FROM school_erp.library_book_copies c

      WHERE c.school_id = ${schoolId}::uuid

      AND c.book_id = ${bookId}::uuid

      ${copyFilter}

      AND (

        c.copy_status = 'issued'

        OR EXISTS (

          SELECT 1

          FROM school_erp.library_book_issues i

          WHERE i.school_id = c.school_id

          AND i.copy_id = c.id

          AND i.returned_on IS NULL
        )
      )

      LIMIT 1

    `
  );

  return rows.length > 0;
}

// ==========================================
// 5. UPDATE BOOK STATUS
// ==========================================

export async function updateBookStatus(
  actor: LibraryActor,
  bookId: string,
  status: "active" | "inactive"
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      await requireBook(
        tx,
        actor.schoolId,
        bookId,
        true
      );

      if (
        status === "inactive" &&
        await hasOpenIssues(
          tx,
          actor.schoolId,
          bookId
        )
      ) {
        throw new StudentError(
          409,
          "Return all issued copies before deactivating the book"
        );
      }

      const rows = await tx.$queryRaw(
        Prisma.sql`

          UPDATE school_erp.library_books

          SET

            status = ${status},

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${bookId}::uuid

          RETURNING *

        `
      );

      return rows;
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// INSERT PHYSICAL COPY
// ==========================================

async function insertCopy(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bookId: string,
  data: CreateBookCopyInput
) {

  const rows = await tx.$queryRaw<
    CopyRecord[]
  >(
    Prisma.sql`

      INSERT INTO school_erp.library_book_copies (

        school_id,

        book_id,

        barcode,

        acquired_on,

        purchase_price,

        condition_notes,

        copy_status
      )

      VALUES (

        ${schoolId}::uuid,

        ${bookId}::uuid,

        ${data.barcode},

        ${data.acquired_on ?? null}::date,

        ${data.purchase_price ?? null}::numeric,

        ${data.condition_notes ?? null},

        'available'
      )

      ON CONFLICT DO NOTHING

      RETURNING *

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      409,
      "Copy code already exists"
    );
  }

  return rows[0];
}

// ==========================================
// 6. ADD SINGLE BOOK COPY
// ==========================================

export async function createBookCopy(
  actor: LibraryActor,
  bookId: string,
  data: CreateBookCopyInput
) {

  requireLibraryAccess(actor);

  validateAcquiredDate(data.acquired_on);

  return prisma.$transaction(
    async (tx) => {

      // Lock order: library code lock first, then the book row lock
      // (see library-codes.ts). Typed and generated codes alike.
      await lockLibraryCodes(tx, actor.schoolId);

      const book = await requireBook(
        tx,
        actor.schoolId,
        bookId,
        true
      );

      if (book.status !== "active") {
        throw new StudentError(
          409,
          "Cannot add copies to an inactive book"
        );
      }

      // No copy code given: use the next generated one.
      if (!data.barcode) {
        const [copy] = await insertGeneratedCopies(
          tx,
          actor.schoolId,
          book,
          1,
          data
        );
        return copy;
      }

      return insertCopy(
        tx,
        actor.schoolId,
        bookId,
        { ...data, barcode: data.barcode }
      );
    },
    {
      // READ COMMITTED + the library code lock: see library-codes.ts.
      isolationLevel: "ReadCommitted",
    }
  );
}

// ==========================================
// 7. ADD MULTIPLE BOOK COPIES
// ==========================================

export async function createBookCopiesBulk(
  actor: LibraryActor,
  bookId: string,
  data: BulkBookCopiesInput
) {

  requireLibraryAccess(actor);

  validateAcquiredDate(data.acquired_on);

  return prisma.$transaction(
    async (tx) => {

      // Lock order: library code lock first, then the book row lock
      // (see library-codes.ts). Typed and generated codes alike.
      await lockLibraryCodes(tx, actor.schoolId);

      const book = await requireBook(
        tx,
        actor.schoolId,
        bookId,
        true
      );

      if (book.status !== "active") {
        throw new StudentError(
          409,
          "Cannot add copies to an inactive book"
        );
      }

      const copies = await insertGeneratedCopies(
        tx,
        actor.schoolId,
        book,
        data.quantity,
        data
      );

      return {
        total_created: copies.length,
        copies,
      };
    },
    {
      // READ COMMITTED + the library code lock: see library-codes.ts.
      isolationLevel: "ReadCommitted",
      timeout: 60000,
    }
  );
}

// ==========================================
// 8. GET BOOK COPIES
// ==========================================

export async function getBookCopies(
  actor: LibraryActor,
  bookId: string,
  filters: BookCopyQueryInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      await requireBook(
        tx,
        actor.schoolId,
        bookId
      );

      const statusFilter = filters.copy_status

        ? Prisma.sql`
            AND copy_status =
              ${filters.copy_status}
          `

        : Prisma.empty;

      const where = Prisma.sql`

        school_id = ${actor.schoolId}::uuid

        AND book_id = ${bookId}::uuid

        ${statusFilter}

      `;

      const offset =
        (filters.page - 1) * filters.limit;

      const copies = await tx.$queryRaw(
        Prisma.sql`

          SELECT *

          FROM school_erp.library_book_copies

          WHERE ${where}

          ORDER BY barcode, id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const counts = await tx.$queryRaw<
        { total: number }[]
      >(
        Prisma.sql`

          SELECT COUNT(*)::integer AS total

          FROM school_erp.library_book_copies

          WHERE ${where}

        `
      );

      const total = counts[0]?.total ?? 0;

      return {

        copies,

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
// 9. GET COPY DETAILS
// ==========================================

export async function getBookCopyById(
  actor: LibraryActor,
  bookId: string,
  copyId: string
) {

  requireLibraryAccess(actor);

  return requireBookCopy(
    prisma,
    actor.schoolId,
    bookId,
    copyId
  );
}

// ==========================================
// 10. UPDATE BOOK COPY
// ==========================================

export async function updateBookCopy(
  actor: LibraryActor,
  bookId: string,
  copyId: string,
  data: UpdateBookCopyInput
) {

  requireLibraryAccess(actor);

  validateAcquiredDate(data.acquired_on);

  return prisma.$transaction(
    async (tx) => {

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
        copyId,
        true
      );

      if (
        copy.copy_status === "withdrawn" ||
        await hasOpenIssues(
          tx,
          actor.schoolId,
          bookId,
          copyId
        )
      ) {
        throw new StudentError(
          409,
          "Issued or withdrawn copies cannot be edited"
        );
      }

      const updates: Prisma.Sql[] = [

        Prisma.sql`
          updated_at = CURRENT_TIMESTAMP
        `,
      ];

      if (data.acquired_on !== undefined) {

        updates.push(
          Prisma.sql`
            acquired_on =
              ${data.acquired_on}::date
          `
        );
      }

      if (data.purchase_price !== undefined) {

        updates.push(
          Prisma.sql`
            purchase_price =
              ${data.purchase_price}::numeric
          `
        );
      }

      if (data.condition_notes !== undefined) {

        updates.push(
          Prisma.sql`
            condition_notes =
              ${data.condition_notes}
          `
        );
      }

      const rows = await tx.$queryRaw<
        CopyRecord[]
      >(
        Prisma.sql`

          UPDATE school_erp.library_book_copies

          SET ${Prisma.join(updates, ", ")}

          WHERE school_id = ${actor.schoolId}::uuid

          AND book_id = ${bookId}::uuid

          AND id = ${copyId}::uuid

          RETURNING *

        `
      );

      return rows[0]!;
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 11. UPDATE COPY STATUS
// ==========================================

export async function updateBookCopyStatus(
  actor: LibraryActor,
  bookId: string,
  copyId: string,
  data: UpdateCopyStatusInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(
    async (tx) => {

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
        copyId,
        true
      );

      if (
        await hasOpenIssues(
          tx,
          actor.schoolId,
          bookId,
          copyId
        )
      ) {
        throw new StudentError(
          409,
          "Issued copies must use the return workflow"
        );
      }

      if (copy.copy_status === "withdrawn") {
        throw new StudentError(
          409,
          "Withdrawn copies cannot be restored"
        );
      }

      if (
        data.copy_status === "available" &&
        book.status !== "active"
      ) {
        throw new StudentError(
          409,
          "Book must be active"
        );
      }

      const rows = await tx.$queryRaw<
        CopyRecord[]
      >(
        Prisma.sql`

          UPDATE school_erp.library_book_copies

          SET

            copy_status =
              ${data.copy_status},

            condition_notes =
              ${data.condition_notes},

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND book_id = ${bookId}::uuid

          AND id = ${copyId}::uuid

          RETURNING *

        `
      );

      return rows[0]!;
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// BULK BOOK IMPORT
// ==========================================

export async function importBooks(
  actor: LibraryActor,
  data: ImportBooksInput
) {
  requireLibraryAccess(actor);

  const schoolId = actor.schoolId;
  const key = (v: string) => v.trim().toLowerCase();

  return prisma.$transaction(
    async (tx) => {
      // Lock order: library code lock first (see library-codes.ts), so the
      // existing-code check below and the codes saved stay consistent.
      await lockLibraryCodes(tx, schoolId);

      const [categories, publishers, authors, existing] = await Promise.all([
        tx.library_categories.findMany({
          where: { school_id: schoolId, status: "active" },
          select: { id: true, name: true },
        }),
        tx.library_publishers.findMany({
          where: { school_id: schoolId },
          select: { id: true, name: true },
        }),
        tx.library_authors.findMany({
          where: { school_id: schoolId },
          select: { id: true, name: true },
        }),
        // Case-insensitive, like the unique index on LOWER(accession_code).
        tx.$queryRaw<{ accession_code: string }[]>(Prisma.sql`
          SELECT accession_code
          FROM school_erp.library_books
          WHERE school_id = ${schoolId}::uuid
          AND LOWER(accession_code) = ANY(${data.books
            .map((b) => b.accession_code.toLowerCase())
            .filter((code) => !!code)}::text[])
        `),
      ]);

      // Names must be unambiguous to be used
      const index = (rows: { id: string; name: string }[]) => {
        const map = new Map<string, string | null>();
        for (const r of rows) map.set(key(r.name), map.has(key(r.name)) ? null : r.id);
        return map;
      };
      const categoryIds = index(categories);
      const publisherIds = index(publishers);
      const authorIds = index(authors);
      const taken = new Set(existing.map((b) => b.accession_code.toLowerCase()));
      const seen = new Set<string>();

      const errors: { row: number; accession_code: string; errors: string[] }[] = [];
      const ready: { row: number; input: Omit<CreateBookInput, "copies">; copies: number }[] = [];

      const lookup = (map: Map<string, string | null>, name: string, label: string, rowErrors: string[]) => {
        const id = map.get(key(name));
        if (id === undefined) rowErrors.push(`${label} "${name}" not found`);
        else if (id === null) rowErrors.push(`${label} "${name}" matches more than one record`);
        return id ?? null;
      };

      data.books.forEach((book, i) => {
        const rowErrors: string[] = [];

        // An empty accession code gets the next automatic code when saved.
        if (book.accession_code) {
          if (taken.has(book.accession_code.toLowerCase())) rowErrors.push("Book code already exists");
          if (seen.has(book.accession_code)) rowErrors.push("Book code repeated in this file");
          seen.add(book.accession_code);
        }

        const category_id = book.category ? lookup(categoryIds, book.category, "Category", rowErrors) : null;
        const publisher_id = book.publisher ? lookup(publisherIds, book.publisher, "Publisher", rowErrors) : null;
        const author_ids = [...new Set(
          book.authors
            .map((name) => lookup(authorIds, name, "Author", rowErrors))
            .filter((id): id is string => !!id)
        )];

        if (rowErrors.length) {
          errors.push({ row: i + 1, accession_code: book.accession_code || "(automatic)", errors: rowErrors });
          return;
        }

        ready.push({
          row: i + 1,
          input: {
            title: book.title,
            accession_code: book.accession_code,
            isbn: book.isbn ?? null,
            category_id,
            publisher_id,
            edition: book.edition ?? null,
            publication_year: book.publication_year ?? null,
            language: book.language ?? null,
            shelf_location: book.shelf_location ?? null,
            description: book.description ?? null,
            author_ids,
          },
          copies: book.copies,
        });
      });

      // Automatic book codes: every code typed anywhere in the file is
      // reserved first, so an empty code followed by a typed BK0001 can
      // never collide. Dry run and save plan the codes the same way; dry-run
      // codes are only an estimate (another transaction may take codes
      // before the save), the save returns the codes actually assigned.
      let automaticCodes: { row: number; accession_code: string }[] = [];

      if (!errors.length) {
        const automaticRows = ready.filter((r) => !r.input.accession_code);
        const codes = await nextBookCodes(
          tx,
          schoolId,
          automaticRows.length,
          data.books
            .map((b) => b.accession_code)
            .filter((code): code is string => !!code)
        );
        automaticRows.forEach((r, i) => {
          r.input.accession_code = codes[i];
        });
        automaticCodes = automaticRows.map((r) => ({
          row: r.row,
          accession_code: r.input.accession_code as string,
        }));
      }

      if (errors.length || data.dry_run) {
        return {
          saved: false,
          total_rows: data.books.length,
          valid_rows: ready.length,
          errors,
          imported: 0,
          copies_created: 0,
          automatic_codes: automaticCodes,
        };
      }

      let copiesCreated = 0;

      for (const row of ready) {
        const book = await insertBook(tx, schoolId, row.input);
        const copies = await insertGeneratedCopies(tx, schoolId, book, row.copies);
        copiesCreated += copies.length;
      }

      return {
        saved: true,
        total_rows: data.books.length,
        valid_rows: ready.length,
        errors,
        imported: ready.length,
        copies_created: copiesCreated,
        automatic_codes: automaticCodes,
      };
    },
    {
      // READ COMMITTED + the library code lock: see library-codes.ts.
      // Duplicate accession codes are still refused by the unique index.
      isolationLevel: "ReadCommitted",
      timeout: 120000,
      maxWait: 10000,
    }
  );
}
