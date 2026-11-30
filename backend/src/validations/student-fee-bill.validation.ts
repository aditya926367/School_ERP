import { z } from "zod";

export const invoiceIdSchema = z.uuid();

// ==========================================
// INDIVIDUAL INVOICE
// ==========================================

export const generateInvoiceSchema = z.object({
  assignment_id: z.uuid(),

  billing_cycle: z.number()
    .int()
    .min(1)
    .max(120),

  due_date: z.iso.date().optional(),
}).strict();

// ==========================================
// BULK INVOICE GENERATION
// ==========================================

export const bulkInvoiceSchema = z.object({
  records: z.array(generateInvoiceSchema)
    .min(1)
    .max(50)
    .refine(
      (records) =>
        new Set(
          records.map(
            (record) =>
              `${record.assignment_id}:${record.billing_cycle}`
          )
        ).size === records.length,

      "Duplicate assignment and billing cycle"
    ),
}).strict();

// ==========================================
// INVOICE FILTERS
// ==========================================

export const invoiceQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),

  student_id: z.uuid().optional(),

  assignment_id: z.uuid().optional(),

  status: z.enum([
    "unpaid",
    "partially_paid",
    "paid",
    "cancelled",
  ]).optional(),

  search: z.string()
    .trim()
    .max(100)
    .optional(),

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
}).strict();

// ==========================================
// PERSONAL INVOICE FILTERS
// ==========================================

export const personalInvoiceQuerySchema =
  invoiceQuerySchema.omit({
    student_id: true,
  });

export type GenerateInvoiceInput =
  z.infer<typeof generateInvoiceSchema>;

export type BulkInvoiceInput =
  z.infer<typeof bulkInvoiceSchema>;

export type InvoiceQueryInput =
  z.infer<typeof invoiceQuerySchema>;

export type PersonalInvoiceQueryInput =
  z.infer<typeof personalInvoiceQuerySchema>;