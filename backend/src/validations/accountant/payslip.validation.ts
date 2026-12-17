import { z } from "zod";

export const payslipIdSchema = z.uuid();

// ==========================================
// PAYROLL MONTH
// ==========================================

const payrollMonthSchema = z.string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-01$/)
  .refine(
    (value) => z.iso.date().safeParse(value).success,
    "Invalid payroll month"
  );

// ==========================================
// PAYSLIP FILTERS
// ==========================================

const commonFields = {
  payroll_month: payrollMonthSchema.optional(),

  payment_status: z.enum([
    "unpaid",
    "partially_paid",
    "paid",
    "inconsistent",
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
};

// ==========================================
// ADMIN / ACCOUNTANT FILTERS
// ==========================================

export const payslipQuerySchema = z.object({

  ...commonFields,

  staff_id: z.uuid().optional(),

  payroll_run_id: z.uuid().optional(),

  staff_type: z.enum([
    "teaching",
    "non_teaching",
  ]).optional(),

  search: z.string()
    .trim()
    .max(120)
    .optional(),

}).strict();

// ==========================================
// EMPLOYEE SELF-SERVICE FILTERS
// ==========================================

export const personalPayslipQuerySchema =
  z.object({
    ...commonFields,
  }).strict();

// ==========================================
// TYPES
// ==========================================

export type PayslipQueryInput =
  z.infer<typeof payslipQuerySchema>;

export type PersonalPayslipQueryInput =
  z.infer<typeof personalPayslipQuerySchema>;