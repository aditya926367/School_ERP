import { Prisma } from "@prisma/client";

import { StudentError } from "./student.service";

// ==========================================
// LIBRARY BOOK AND COPY CODES
// ==========================================
//
// Human-readable codes that work with or without a barcode scanner.
//
// - Book code: stored in library_books.accession_code. When the user leaves
//   it empty, the next code is BK0001, BK0002, ... (at least 4 digits).
//   A code typed by the user is kept as typed (upper case).
// - Copy code: stored in library_book_copies.barcode, so the code printed
//   on the label, typed by hand or read by a scanner is the same value.
//   It is the book code + "-" + a 3-digit number: BK0001-001, BK0001-002.
//
// Codes are unique per school (unique indexes on (school_id,
// accession_code) and (school_id, barcode)). Books and copies are never
// deleted (copies are withdrawn), and the next number is always the highest
// existing number + 1, so a code is never reused. Copies created before
// this change keep their old BC-... barcodes.
//
// Concurrency: one transaction-level advisory lock per school serialises
// every write of book or copy codes (see lockLibraryCodes). Callers run in
// READ COMMITTED so that, once the lock is held, each query sees every
// code committed by the previous holder. The unique indexes stay as the
// final guard.

export const BOOK_CODE_PREFIX = "BK";
const BOOK_CODE_DIGITS = 4;
const COPY_CODE_DIGITS = 3;
export const MAX_BOOK_CODE_LENGTH = 60; // library_books.accession_code VARCHAR(60)
export const MAX_COPY_CODE_LENGTH = 80; // library_book_copies.barcode VARCHAR(80)
// Highest sequence number handed out (15 digits): far beyond any library,
// and exact in JavaScript numbers. Past it, generation stops with a clear
// error (codes can still be typed). Existing codes with a larger number
// (e.g. a typed BK99999999999999999) are ignored when finding the next
// number: a generated code (at most 15 digits) can never equal them.
const MAX_SEQUENCE = 999_999_999_999_999;

// Codes typed by users are checked in validations/book.validation.ts
// (NEW_CODE_PATTERN). Codes that already exist are never changed.

// Lock order (all code writers): 1. this per-school advisory lock, taken
// as the FIRST statement of the transaction; 2. row locks (book, order).
// Every transaction that writes library_books.accession_code or
// library_book_copies.barcode (book create, copy create, bulk import,
// order receipt) follows it, typed or automatic codes alike, so code
// writers queue on this lock and cannot deadlock on each other. The lock
// is re-entrant within a transaction (taking it again is harmless).
export async function lockLibraryCodes(
  tx: Prisma.TransactionClient,
  schoolId: string
) {

  await tx.$executeRaw(
    Prisma.sql`
      SELECT pg_advisory_xact_lock(
        hashtextextended(${`school_erp.library_codes:${schoolId}`}, 0)
      )
    `
  );
}

function sequenceStart(highestUsed: string | null | undefined, count: number) {

  const highest = Number(highestUsed ?? 0);

  if (
    !Number.isSafeInteger(highest) ||
    highest + count > MAX_SEQUENCE
  ) {
    throw new StudentError(
      409,
      "No more automatic library codes are available. Enter the code manually."
    );
  }

  return highest + 1;
}

// Number in an automatic book code ("BK0012" -> 12), else null.
function bookCodeNumber(code: string): number | null {
  const match = /^BK([0-9]+)$/.exec(code);
  return match ? Number(match[1]) : null;
}

// The next `count` automatic book codes (BK0001, ...). `reserved` are codes
// that will be saved in the same transaction (e.g. typed codes of a bulk
// import), so automatic codes never collide with them.
export async function nextBookCodes(
  tx: Prisma.TransactionClient,
  schoolId: string,
  count: number,
  reserved: string[] = []
): Promise<string[]> {

  if (count <= 0) {
    return [];
  }

  await lockLibraryCodes(tx, schoolId);

  const rows = await tx.$queryRaw<{ max: string | null }[]>(
    Prisma.sql`
      SELECT MAX(n)::text AS max
      FROM (
        -- Case-insensitive, like the unique index on LOWER(accession_code):
        -- a legacy "bk0005" also blocks BK0005.
        SELECT SUBSTRING(UPPER(accession_code) FROM '^BK([0-9]{1,30})$')::numeric AS n
        FROM school_erp.library_books
        WHERE school_id = ${schoolId}::uuid
        AND accession_code ILIKE 'BK%'
      ) used
      WHERE n <= ${MAX_SEQUENCE}::numeric
    `
  );

  const reservedMax = Math.max(
    0,
    ...reserved
      .map(bookCodeNumber)
      .filter((n): n is number => n !== null && n <= MAX_SEQUENCE)
  );

  const start = sequenceStart(
    String(Math.max(Number(rows[0]?.max ?? 0), reservedMax)),
    count
  );

  return Array.from(
    { length: count },
    (_, i) => `${BOOK_CODE_PREFIX}${String(start + i).padStart(BOOK_CODE_DIGITS, "0")}`
  );
}

// Next automatic book code for the school, e.g. BK0001.
export async function nextBookCode(
  tx: Prisma.TransactionClient,
  schoolId: string
): Promise<string> {

  const [code] = await nextBookCodes(tx, schoolId, 1);

  return code;
}

// The next `count` copy codes for a book, e.g. BK0001-004, BK0001-005.
export async function nextCopyCodes(
  tx: Prisma.TransactionClient,
  schoolId: string,
  bookCode: string,
  count: number
): Promise<string[]> {

  if (count <= 0) {
    return [];
  }

  await lockLibraryCodes(tx, schoolId);

  const prefix = `${bookCode}-`;

  // Highest number already used after "<book code>-" in this school,
  // whichever book the copy belongs to (typed codes included), so a new
  // code can never collide.
  const rows = await tx.$queryRaw<{ max: string | null }[]>(
    Prisma.sql`
      SELECT MAX(n)::text AS max
      FROM (
        SELECT CASE
          WHEN SUBSTRING(barcode FROM ${prefix.length + 1}::integer) ~ '^[0-9]{1,30}$'
          THEN SUBSTRING(barcode FROM ${prefix.length + 1}::integer)::numeric
        END AS n
        FROM school_erp.library_book_copies
        WHERE school_id = ${schoolId}::uuid
        -- Case-insensitive, like the unique index on LOWER(barcode).
        AND LOWER(LEFT(barcode, ${prefix.length}::integer)) = LOWER(${prefix})
      ) used
      WHERE n <= ${MAX_SEQUENCE}::numeric
    `
  );

  const start = sequenceStart(rows[0]?.max, count);

  const codes = Array.from(
    { length: count },
    (_, i) => `${prefix}${String(start + i).padStart(COPY_CODE_DIGITS, "0")}`
  );

  if (codes.some((code) => code.length > MAX_COPY_CODE_LENGTH)) {
    throw new StudentError(
      400,
      `The book code is too long to build copy codes (copy codes are at most ${MAX_COPY_CODE_LENGTH} characters).`
    );
  }

  return codes;
}
