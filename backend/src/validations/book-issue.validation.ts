import { z } from "zod";

export const issueIdSchema = z.uuid();

const remarksSchema = z.string()
  .trim()
  .max(2000)
  .nullable()
  .optional();

// ==========================================
// ISSUE BOOK
// ==========================================

export const createBookIssueSchema = z.object({

  member_id: z.uuid(),

  copy_id: z.uuid(),

  remarks: remarksSchema,

}).strict();

// ==========================================
// RETURN BOOK
// ==========================================

export const returnBookSchema = z.object({

  return_condition: z.enum([
    "available",
    "damaged",
    "lost",
  ]).default("available"),

  remarks: remarksSchema,

}).strict().refine(

  (data) =>
    data.return_condition === "available" ||
    Boolean(data.remarks?.trim()),

  "Remarks are required for damaged or lost books"
);

// ==========================================
// RENEW BOOK
// ==========================================

export const renewBookSchema = z.object({

  expected_renewal_count: z.number()
    .int()
    .min(0)
    .max(10),

}).strict();

// ==========================================
// ISSUE HISTORY FILTERS
// ==========================================

export const bookIssueQuerySchema = z.object({

  member_id: z.uuid().optional(),

  book_id: z.uuid().optional(),

  copy_id: z.uuid().optional(),

  status: z.enum([
    "issued",
    "returned",
    "overdue",
  ]).optional(),

  search: z.string()
    .trim()
    .max(240)
    .optional(),

  from_date: z.iso.date().optional(),

  to_date: z.iso.date().optional(),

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

}).strict().refine(

  (data) =>
    !data.from_date ||
    !data.to_date ||
    data.from_date <= data.to_date,

  "Invalid date range"
);

// ==========================================
// BARCODE LOOKUP
// ==========================================

export const barcodeSchema = z.string()
  .trim()
  .min(1)
  .max(80);

// ==========================================
// TYPES
// ==========================================

export type CreateBookIssueInput =
  z.infer<typeof createBookIssueSchema>;

export type ReturnBookInput =
  z.infer<typeof returnBookSchema>;

export type RenewBookInput =
  z.infer<typeof renewBookSchema>;

export type BookIssueQueryInput =
  z.infer<typeof bookIssueQuerySchema>;