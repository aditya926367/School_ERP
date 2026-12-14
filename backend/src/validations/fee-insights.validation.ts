import { z } from "zod";

// GET /api/accountant/fee-students
export const feeStudentQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),
  class_id: z.uuid().optional(),
  section_id: z.uuid().optional(),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
}).strict();

const dateRange = {
  from_date: z.iso.date(),
  to_date: z.iso.date(),
};

const validRange = (data: { from_date: string; to_date: string }) => data.from_date <= data.to_date;
const maxDays = (days: number) => (data: { from_date: string; to_date: string }) =>
  (Date.parse(data.to_date) - Date.parse(data.from_date)) / 86400000 <= days;

// GET /api/accountant/fee-logs
export const feeLogQuerySchema = z.object({
  ...dateRange,
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
}).strict()
  .refine(validRange, { message: "Invalid date range", path: ["to_date"] })
  .refine(maxDays(366), { message: "Choose at most one year", path: ["to_date"] });

// GET /api/accountant/fee-projection
export const feeProjectionQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),
}).strict();

// GET /api/accountant/fee-reconciliations
export const reconciliationRangeSchema = z.object({
  ...dateRange,
}).strict()
  .refine(validRange, { message: "Invalid date range", path: ["to_date"] })
  .refine(maxDays(92), { message: "Choose at most three months", path: ["to_date"] });

// PUT /api/accountant/fee-reconciliations/:date
export const reconciliationDateSchema = z.iso.date();

export const saveBankAmountSchema = z.object({
  bank_amount: z.string()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, "Enter the bank amount with at most two decimals"),
}).strict();

export type FeeStudentQueryInput = z.infer<typeof feeStudentQuerySchema>;
export type FeeLogQueryInput = z.infer<typeof feeLogQuerySchema>;
export type FeeProjectionQueryInput = z.infer<typeof feeProjectionQuerySchema>;
export type ReconciliationRangeInput = z.infer<typeof reconciliationRangeSchema>;
export type SaveBankAmountInput = z.infer<typeof saveBankAmountSchema>;
