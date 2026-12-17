import { z } from "zod";

export const paymentIdSchema = z.uuid();

export const paymentMoneySchema = z.string()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Amount must contain maximum two decimal places"
  )
  .refine(
    (value) => Number(value) > 0,
    "Amount must be greater than zero"
  );

export const paymentModeSchema = z.enum([
  "cash",
  "upi",
  "bank_transfer",
  "cheque",
  "card",
  "dd",
]);

const allocationSchema = z.object({
  invoice_id: z.uuid(),
  amount: paymentMoneySchema,
}).strict();

export const collectPaymentSchema = z.object({
  student_id: z.uuid(),
  idempotency_key: z.uuid(),
  payment_date: z.iso.date(),
  amount: paymentMoneySchema,
  payment_mode: paymentModeSchema,

  // Blank / spaces-only counts as "no reference", so the rule below
  // answers with a clear message for non-cash modes.
  transaction_reference: z.string()
    .trim()
    .max(120)
    .transform((value) => value || null)
    .nullable()
    .optional(),

  remarks: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

  allocations: z.array(allocationSchema)
    .min(1)
    .max(50)
    .refine(
      (items) =>
        new Set(
          items.map((item) => item.invoice_id)
        ).size === items.length,
      "Duplicate invoice IDs are not allowed"
    ),
}).strict().superRefine((data, ctx) => {
  if (
    data.payment_mode !== "cash" &&
    !data.transaction_reference
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["transaction_reference"],
      message:
        "Transaction reference is required for non-cash payments",
    });
  }
});

export const outstandingInvoiceQuerySchema =
  z.object({
    academic_year_id: z.uuid().optional(),

    page: z.coerce.number()
      .int()
      .min(1)
      .max(1000000)
      .default(1),

    limit: z.coerce.number()
      .int()
      .min(1)
      .max(100)
      .default(50),
  }).strict();

export type CollectPaymentInput =
  z.infer<typeof collectPaymentSchema>;

export type OutstandingInvoiceQueryInput =
  z.infer<typeof outstandingInvoiceQuerySchema>;