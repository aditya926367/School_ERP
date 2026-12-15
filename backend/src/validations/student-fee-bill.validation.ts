import { z } from "zod";

export const invoiceIdSchema = z.uuid();

// ==========================================
// INDIVIDUAL INVOICE
// ==========================================

const billingCycleSchema = z.number()
  .int()
  .min(1)
  .max(120);

// A blank or missing due date is a 400 with a clear message, never a server error
const requiredDueDateSchema = z.iso.date({
  error: (issue) =>
    issue.input === undefined || issue.input === null || issue.input === ""
      ? "Due date is required"
      : "Due date must be a valid date (YYYY-MM-DD)",
});

export const generateInvoiceSchema = z.object({
  assignment_id: z.uuid(),

  billing_cycle: billingCycleSchema,

  due_date: requiredDueDateSchema,
}).strict();

// Bulk records may leave the due date out; it is then worked out
// from the fee structure's due day.
const bulkInvoiceRecordSchema = z.object({
  assignment_id: z.uuid(),

  billing_cycle: billingCycleSchema,

  due_date: z.iso.date({ error: "Due date must be a valid date (YYYY-MM-DD)" }).optional(),
}).strict();

// ==========================================
// BULK INVOICE GENERATION
// ==========================================

export const bulkInvoiceSchema = z.object({
  records: z.array(bulkInvoiceRecordSchema)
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
  z.infer<typeof bulkInvoiceRecordSchema>;

export type BulkInvoiceInput =
  z.infer<typeof bulkInvoiceSchema>;

export type InvoiceQueryInput =
  z.infer<typeof invoiceQuerySchema>;

export type PersonalInvoiceQueryInput =
  z.infer<typeof personalInvoiceQuerySchema>;