import { z } from "zod";

// ==========================================
// COMMON VALIDATION
// ==========================================

export const libraryFineIdSchema = z.uuid();

export const fineStatusSchema = z.enum([
  "unpaid",
  "partially_paid",
  "paid",
  "waived",
]);

export const finePaymentModeSchema = z.enum([
  "cash",
  "upi",
  "bank_transfer",
  "card",
  "cheque",
  "dd",
]);

const fineAmountSchema = z.string()
  .regex(
    /^\d{1,8}(\.\d{1,2})?$/,
    "Invalid payment amount"
  )
  .refine(
    (value) => Number(value) > 0,
    "Payment amount must be greater than zero"
  );

// ==========================================
// COLLECT FINE PAYMENT
// ==========================================

export const collectLibraryFineSchema = z.object({

  idempotency_key: z.uuid(),

  amount: fineAmountSchema,

  payment_mode: finePaymentModeSchema,

  transaction_reference: z.string()
    .trim()
    .min(1)
    .max(120)
    .nullable()
    .optional(),

  remarks: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

}).strict().refine(

  (data) =>
    data.payment_mode === "cash" ||
    Boolean(data.transaction_reference),

  {
    message: "Transaction reference is required",
    path: ["transaction_reference"],
  }
);

// ==========================================
// DAMAGE / LOSS CHARGE (separate from the overdue fine)
// ==========================================
// The type follows the return condition of the issue: "damaged" gives a
// damage charge, "lost" a loss (replacement) charge. One per issue.
export const fineTypeSchema = z.enum([
  "overdue",
  "damage",
  "loss",
]);

export const assessLibraryPenaltySchema = z.object({
  issue_id: z.uuid(),
  amount: z.string()
    .regex(
      /^\d{1,6}(\.\d{1,2})?$/,
      "Invalid charge amount"
    )
    .refine(
      (value) => Number(value) > 0,
      "Charge amount must be greater than zero"
    ),
  remarks: z.string()
    .trim()
    .min(3)
    .max(1000),
}).strict();

// ==========================================
// WAIVE OUTSTANDING FINE
// ==========================================

export const waiveLibraryFineSchema = z.object({

  reason: z.string()
    .trim()
    .min(5)
    .max(2000),

}).strict();

// ==========================================
// PAGINATION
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

// ==========================================
// FINE LIST FILTERS
// ==========================================

export const libraryFineQuerySchema = z.object({

  member_id: z.uuid().optional(),

  issue_id: z.uuid().optional(),

  status: fineStatusSchema.optional(),

  fine_type: fineTypeSchema.optional(),

  outstanding_only: z.enum([
    "true",
    "false",
  ]).transform(
    (value) => value === "true"
  ).optional(),

  search: z.string()
    .trim()
    .max(240)
    .optional(),

  ...paginationFields,

}).strict();

// ==========================================
// PAYMENT HISTORY FILTERS
// ==========================================

export const libraryFinePaymentQuerySchema =
  z.object({

    fine_id: z.uuid().optional(),

    member_id: z.uuid().optional(),

    payment_mode:
      finePaymentModeSchema.optional(),

    from_date: z.iso.date().optional(),

    to_date: z.iso.date().optional(),

    search: z.string()
      .trim()
      .max(180)
      .optional(),

    ...paginationFields,

  }).strict().refine(

    (data) =>
      !data.from_date ||
      !data.to_date ||
      data.from_date <= data.to_date,

    "Invalid date range"
  );

// ==========================================
// TYPES
// ==========================================

export type CollectLibraryFineInput =
  z.infer<typeof collectLibraryFineSchema>;

export type WaiveLibraryFineInput =
  z.infer<typeof waiveLibraryFineSchema>;

export type LibraryFineQueryInput =
  z.infer<typeof libraryFineQuerySchema>;

export type LibraryFinePaymentQueryInput =
  z.infer<typeof libraryFinePaymentQuerySchema>;
export type AssessLibraryPenaltyInput =
  z.infer<typeof assessLibraryPenaltySchema>;
