import { z } from "zod";

import {
  paymentModeSchema,
} from "./fee-collection.validation";

export const receiptIdSchema = z.uuid();

// ==========================================
// PAYMENT HISTORY FILTERS
// ==========================================

const historyFields = z.object({
  student_id: z.uuid().optional(),

  payment_mode: paymentModeSchema.optional(),

  status: z.string()
    .trim()
    .min(1)
    .max(20)
    .optional(),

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
}).strict();

export const paymentHistoryQuerySchema =
  historyFields.refine(
    (data) =>
      !data.from_date ||
      !data.to_date ||
      data.from_date <= data.to_date,

    {
      message:
        "End date cannot precede start date",

      path: ["to_date"],
    }
  );

// ==========================================
// STUDENT / PARENT PAYMENT FILTERS
// ==========================================

export const personalPaymentHistorySchema =
  historyFields.omit({
    student_id: true,
    status: true,
  }).refine(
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

export type PaymentHistoryQuery =
  z.infer<typeof paymentHistoryQuerySchema>;

export type PersonalPaymentHistoryQuery =
  z.infer<typeof personalPaymentHistorySchema>;