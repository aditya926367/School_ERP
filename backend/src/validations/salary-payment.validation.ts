import { z } from "zod";

import {
  paymentModeSchema,
} from "./fee-collection.validation";

export const salaryPaymentIdSchema = z.uuid();

// ==========================================
// SALARY PAYMENT AMOUNT
// ==========================================

const salaryPaymentMoneySchema = z.string()
  .regex(
    /^\d{1,12}(\.\d{1,2})?$/,
    "Invalid salary payment amount"
  )
  .refine(
    (value) => /[1-9]/.test(value),
    "Amount must be greater than zero"
  );

// ==========================================
// RECORD SALARY PAYMENT
// ==========================================

export const createSalaryPaymentSchema = z.object({

  payroll_item_id: z.uuid(),

  idempotency_key: z.uuid(),

  payment_date: z.iso.date(),

  amount: salaryPaymentMoneySchema,

  payment_mode: paymentModeSchema,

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

}).strict().superRefine((data, ctx) => {

  if (
    data.payment_mode !== "cash" &&
    !data.transaction_reference
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["transaction_reference"],
      message:
        "Transaction reference is required",
    });
  }
});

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
// PAYMENT HISTORY FILTERS
// ==========================================

export const salaryPaymentQuerySchema = z.object({

  staff_id: z.uuid().optional(),

  payroll_run_id: z.uuid().optional(),

  payroll_item_id: z.uuid().optional(),

  payment_mode: paymentModeSchema.optional(),

  from_date: z.iso.date().optional(),

  to_date: z.iso.date().optional(),

  search: z.string()
    .trim()
    .max(120)
    .optional(),

  ...paginationFields,

}).strict().refine(
  (data) =>
    !data.from_date ||
    !data.to_date ||
    data.from_date <= data.to_date,

  {
    message: "Invalid date range",
    path: ["to_date"],
  }
);

// ==========================================
// PENDING SALARY FILTERS
// ==========================================

export const pendingSalaryQuerySchema = z.object({

  staff_id: z.uuid().optional(),

  payroll_run_id: z.uuid().optional(),

  staff_type: z.enum([
    "teaching",
    "non_teaching",
  ]).optional(),

  ...paginationFields,

}).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateSalaryPaymentInput =
  z.infer<typeof createSalaryPaymentSchema>;

export type SalaryPaymentQueryInput =
  z.infer<typeof salaryPaymentQuerySchema>;

export type PendingSalaryQueryInput =
  z.infer<typeof pendingSalaryQuerySchema>;