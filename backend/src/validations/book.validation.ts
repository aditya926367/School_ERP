import { z } from "zod";

// New book and copy codes typed by users: capital letters, digits and
// - . / inside, starting and ending with a letter or digit. Easy to type,
// read and print in Code 128. Input is upper-cased first. Empty = automatic.
// Only new codes are checked: existing (legacy) codes are never re-validated,
// and code lookups (issue, return, stock check...) accept any stored value.
export const NEW_CODE_PATTERN = /^[A-Z0-9](?:[A-Z0-9./-]*[A-Z0-9])?$/;
export const NEW_CODE_MESSAGE =
  "Use capital letters, digits and - . / only, starting and ending with a letter or digit";

const newCodeSchema = (max: number) => z.string()
  .trim()
  .toUpperCase()
  .max(max)
  .refine(
    (value) => value === "" || NEW_CODE_PATTERN.test(value),
    NEW_CODE_MESSAGE
  );

export const bookIdSchema = z.uuid();

export const bookStatusSchema = z.enum([
  "active",
  "inactive",
]);

export const copyStatusSchema = z.enum([
  "available",
  "issued",
  "damaged",
  "lost",
  "withdrawn",
]);

// Issued status will only be controlled
// through the Book Issue & Return module.

const manualCopyStatusSchema = z.enum([
  "available",
  "damaged",
  "lost",
  "withdrawn",
]);

const authorIdsSchema = z.array(z.uuid())
  .max(20)
  .refine(
    (ids) => new Set(ids).size === ids.length,
    "Duplicate author IDs are not allowed"
  );

const moneySchema = z.string()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Invalid purchase price"
  );

// ==========================================
// CREATE BOOK
// ==========================================

export const createBookSchema = z.object({

  title: z.string()
    .trim()
    .min(2)
    .max(240),

  // Optional: left empty, the next automatic book code (BK0001, ...) is used.
  accession_code: newCodeSchema(60)
    .optional(),

  isbn: z.string()
    .trim()
    .min(1)
    .max(30)
    .nullable()
    .optional(),

  category_id: z.uuid()
    .nullable()
    .optional(),

  publisher_id: z.uuid()
    .nullable()
    .optional(),

  edition: z.string()
    .trim()
    .max(60)
    .nullable()
    .optional(),

  publication_year: z.number()
    .int()
    .min(1)
    .max(9999)
    .nullable()
    .optional(),

  language: z.string()
    .trim()
    .max(60)
    .nullable()
    .optional(),

  shelf_location: z.string()
    .trim()
    .max(100)
    .nullable()
    .optional(),

  description: z.string()
    .trim()
    .max(5000)
    .nullable()
    .optional(),

  author_ids: authorIdsSchema.default([]),

  // Copies to create with the book, in the same transaction
  // (barcodes are generated). 0 = add copies later.
  copies: z.number()
    .int()
    .min(0)
    .max(100)
    .default(0),

}).strict();

// Accession code remains immutable.
// Copies are added through the copies endpoints, not by editing a book.
// POST /books (Book Master "Add Book"). A normal book needs at least one
// physical copy. A title to be bought later (Book Orders) is created with
// catalog_only = true and no copies ("Catalog only / purchase pending");
// its copies are added when the order is received.
export const createBookRequestSchema =
  createBookSchema.extend({
    catalog_only: z.boolean().default(false),
  }).superRefine((data, ctx) => {

    if (!data.catalog_only && data.copies < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["copies"],
        message:
          "Add at least one physical copy, or choose Catalog only (purchase pending)",
      });
    }

    if (data.catalog_only && data.copies > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["copies"],
        message: "A Catalog only book is created without copies",
      });
    }
  });

// Book and copy codes cannot be changed here. author_ids has no default
// in an update: left out, the book keeps its authors (with the create
// default it was always [], which removed the authors on every edit).
export const updateBookSchema =
  createBookSchema.omit({
    accession_code: true,
    copies: true,
    author_ids: true,
  }).extend({
    author_ids: authorIdsSchema,
  }).partial().refine(

    (data) => Object.keys(data).length > 0,

    "At least one field is required"
  );

export const updateBookStatusSchema = z.object({

  status: bookStatusSchema,

}).strict();

// ==========================================
// ADD PHYSICAL COPY
// ==========================================

export const createBookCopySchema = z.object({

  // Optional: left empty, the next copy code (BK0001-001, ...) is used.
  barcode: newCodeSchema(80)
    .optional(),

  acquired_on: z.iso.date()
    .nullable()
    .optional(),

  purchase_price: moneySchema
    .nullable()
    .optional(),

  condition_notes: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

}).strict();

// ==========================================
// ADD MULTIPLE COPIES
// ==========================================

export const bulkBookCopiesSchema = z.object({

  quantity: z.number()
    .int()
    .min(1)
    .max(100),

  acquired_on: z.iso.date()
    .nullable()
    .optional(),

  purchase_price: moneySchema
    .nullable()
    .optional(),

  condition_notes: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

}).strict();

// ==========================================
// BULK BOOK IMPORT (CSV rows parsed by the client)
// ==========================================
// Category, publisher and authors are given by name and must already
// exist in the catalog. Nothing is saved unless every row is valid.

export const importBookRowSchema = z.object({
  title: z.string().trim().min(2).max(240),

  // Empty = next automatic book code.
  accession_code: newCodeSchema(60)
    .default(""),

  isbn: z.string().trim().min(1).max(30).nullable().optional(),

  category: z.string().trim().min(1).max(100).nullable().optional(),

  publisher: z.string().trim().min(1).max(180).nullable().optional(),

  authors: z.array(z.string().trim().min(1).max(180)).max(20).default([]),

  edition: z.string().trim().max(60).nullable().optional(),

  publication_year: z.number().int().min(1).max(9999).nullable().optional(),

  language: z.string().trim().max(60).nullable().optional(),

  shelf_location: z.string().trim().max(100).nullable().optional(),

  description: z.string().trim().max(5000).nullable().optional(),

  copies: z.number().int().min(0).max(100).default(0),
}).strict();

export const importBooksSchema = z.object({
  books: z.array(importBookRowSchema).min(1).max(500),

  // true: only check the rows and report errors, save nothing
  dry_run: z.boolean().default(false),
}).strict();

export type ImportBooksInput =
  z.infer<typeof importBooksSchema>;

// ==========================================
// UPDATE COPY
// ==========================================

export const updateBookCopySchema =
  createBookCopySchema.omit({

    barcode: true,

  }).partial().refine(

    (data) => Object.keys(data).length > 0,

    "At least one field is required"
  );

export const updateCopyStatusSchema = z.object({

  copy_status: manualCopyStatusSchema,

  condition_notes: z.string()
    .trim()
    .min(3)
    .max(2000),

}).strict();

// ==========================================
// QUERY FILTERS
// ==========================================

const paginationFields = {

  page: z.coerce.number()
    .int()
    .min(1)
    .max(1000000)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),
};

export const bookQuerySchema = z.object({

  search: z.string()
    .trim()
    .max(240)
    .optional(),

  category_id: z.uuid().optional(),

  author_id: z.uuid().optional(),

  publisher_id: z.uuid().optional(),

  status: bookStatusSchema.optional(),

  availability: z.enum([
    "available",
    "unavailable",
  ]).optional(),

  ...paginationFields,

}).strict();

export const bookCopyQuerySchema = z.object({

  copy_status: copyStatusSchema.optional(),

  ...paginationFields,

}).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateBookInput =
  z.infer<typeof createBookSchema>;

export type UpdateBookInput =
  z.infer<typeof updateBookSchema>;

export type CreateBookCopyInput =
  z.infer<typeof createBookCopySchema>;

export type BulkBookCopiesInput =
  z.infer<typeof bulkBookCopiesSchema>;

export type UpdateBookCopyInput =
  z.infer<typeof updateBookCopySchema>;

export type UpdateCopyStatusInput =
  z.infer<typeof updateCopyStatusSchema>;

export type BookQueryInput =
  z.infer<typeof bookQuerySchema>;

export type BookCopyQueryInput =
  z.infer<typeof bookCopyQuerySchema>;
