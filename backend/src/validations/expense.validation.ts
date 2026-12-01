import { z } from "zod";

import {
  paymentMoneySchema,
  paymentModeSchema,
} from "./fee-collection.validation";

export const expenseIdSchema = z.uuid();

// ==========================================
// EXPENSE STATUS
// ==========================================

export const expenseStatusSchema = z.enum([
  "draft",
  "submitted",
  "approved",
  "paid",
  "cancelled",
]);

// ==========================================
// CREATE EXPENSE
// ==========================================

export const createExpenseSchema = z.object({
  expense_date: z.iso.date(),

  category: z.string()
    .trim()
    .min(2)
    .max(100),

  payee: z.string()
    .trim()
    .min(1)
    .max(180)
    .nullable()
    .optional(),

  description: z.string()
    .trim()
    .min(3)
    .max(5000),

  amount: paymentMoneySchema,

}).strict();

// ==========================================
// UPDATE DRAFT EXPENSE
// ==========================================

export const updateExpenseSchema =
  createExpenseSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

// ==========================================
// RECORD EXPENSE PAYMENT
// ==========================================

export const payExpenseSchema = z.object({
  payment_date: z.iso.date(),

  payment_mode: paymentModeSchema,

  reference_no: z.string()
    .trim()
    .min(1)
    .max(120)
    .nullable()
    .optional(),

}).strict().superRefine((data, ctx) => {

  if (
    data.payment_mode !== "cash" &&
    !data.reference_no
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["reference_no"],
      message:
        "Payment reference is required for non-cash payments",
    });
  }
});

// ==========================================
// CANCEL EXPENSE
// ==========================================

export const cancelExpenseSchema = z.object({
  reason: z.string()
    .trim()
    .min(3)
    .max(2000),

}).strict();

// ==========================================
// EXPENSE FILTERS
// ==========================================

export const expenseQuerySchema = z.object({

  category: z.string()
    .trim()
    .max(100)
    .optional(),

  status: expenseStatusSchema.optional(),

  payment_mode: paymentModeSchema.optional(),

  from_date: z.iso.date().optional(),

  to_date: z.iso.date().optional(),

  search: z.string()
    .trim()
    .max(120)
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
// TYPES
// ==========================================

export type CreateExpenseInput =
  z.infer<typeof createExpenseSchema>;

export type UpdateExpenseInput =
  z.infer<typeof updateExpenseSchema>;

export type PayExpenseInput =
  z.infer<typeof payExpenseSchema>;

export type CancelExpenseInput =
  z.infer<typeof cancelExpenseSchema>;

export type ExpenseQueryInput =
  z.infer<typeof expenseQuerySchema>;