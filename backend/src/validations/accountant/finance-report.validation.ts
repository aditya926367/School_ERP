import { z } from "zod";

// ==========================================
// ACADEMIC FEE REPORT
// ==========================================

export const financeReportQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),

  class_id: z.uuid().optional(),
}).strict();

// ==========================================
// COLLECTION / EXPENSE DATE FILTER
// ==========================================

export const cashReportQuerySchema = z.object({
  from_date: z.iso.date(),

  to_date: z.iso.date(),
}).strict().superRefine((data, ctx) => {

  if (data.from_date > data.to_date) {
    ctx.addIssue({
      code: "custom",
      path: ["to_date"],
      message: "Invalid date range",
    });

    return;
  }

  const days =
    (
      Date.parse(data.to_date) -
      Date.parse(data.from_date)
    ) / 86400000;

  if (days > 366) {
    ctx.addIssue({
      code: "custom",
      path: ["to_date"],
      message: "Report period cannot exceed 367 days",
    });
  }
});

// ==========================================
// RECONCILIATION FILTER
// ==========================================

export const reconciliationQuerySchema = z.object({
  student_id: z.uuid().optional(),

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
// TYPES
// ==========================================

export type FinanceReportQuery =
  z.infer<typeof financeReportQuerySchema>;

export type CashReportQuery =
  z.infer<typeof cashReportQuerySchema>;

export type ReconciliationQuery =
  z.infer<typeof reconciliationQuerySchema>;