import { z } from "zod";

export const payrollIdSchema = z.uuid();

const payrollMonthSchema = z.string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-01$/)
  .refine(
    (value) => z.iso.date().safeParse(value).success,
    "Invalid payroll month"
  );

const moneySchema = z.string()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Invalid monetary amount"
  );

export const generatePayrollSchema = z.object({
  payroll_month: payrollMonthSchema,

  working_days: z.number()
    .int()
    .min(1)
    .max(31),

}).strict();

export const updatePayrollItemSchema = z.object({

  unpaid_days: z.number()
    .min(0)
    .max(31)
    .multipleOf(0.5),

  additional_earnings:
    moneySchema.default("0"),

  additional_deductions:
    moneySchema.default("0"),

  attendance_reviewed:
    z.literal(true),

  remarks: z.string()
    .trim()
    .min(3)
    .max(2000),

}).strict();

export const payrollQuerySchema = z.object({

  payroll_month:
    payrollMonthSchema.optional(),

  status: z.enum([
    "draft",
    "submitted",
    "approved",
    "cancelled",
  ]).optional(),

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

export const payrollItemsQuerySchema = z.object({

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

export const cancelPayrollSchema = z.object({

  reason: z.string()
    .trim()
    .min(3)
    .max(2000),

}).strict();

export type GeneratePayrollInput =
  z.infer<typeof generatePayrollSchema>;

export type UpdatePayrollItemInput =
  z.infer<typeof updatePayrollItemSchema>;

export type PayrollQueryInput =
  z.infer<typeof payrollQuerySchema>;

export type PayrollItemsQueryInput =
  z.infer<typeof payrollItemsQuerySchema>;