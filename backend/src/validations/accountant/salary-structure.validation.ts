import { z } from "zod";

import {
  paymentMoneySchema,
} from "./fee-collection.validation";

export const salaryIdSchema = z.uuid();

const salaryMoneySchema = z.string()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Invalid monetary amount"
  );

// ==========================================
// CREATE SALARY STRUCTURE / REVISION
// ==========================================

export const createSalaryStructureSchema = z.object({

  staff_id: z.uuid(),

  effective_from: z.iso.date(),

  basic_salary: paymentMoneySchema,

  hra: salaryMoneySchema.default("0"),

  transport_allowance:
    salaryMoneySchema.default("0"),

  medical_allowance:
    salaryMoneySchema.default("0"),

  other_allowance:
    salaryMoneySchema.default("0"),

  pf_deduction:
    salaryMoneySchema.default("0"),

  esi_deduction:
    salaryMoneySchema.default("0"),

  tds_deduction:
    salaryMoneySchema.default("0"),

  professional_tax:
    salaryMoneySchema.default("0"),

  other_deduction:
    salaryMoneySchema.default("0"),

  remarks: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

}).strict();

// ==========================================
// SALARY STRUCTURE FILTERS
// ==========================================

export const salaryStructureQuerySchema = z.object({

  staff_id: z.uuid().optional(),

  staff_type: z.enum([
    "teaching",
    "non_teaching",
  ]).optional(),

  search: z.string()
    .trim()
    .max(100)
    .optional(),

  as_of_date: z.iso.date().optional(),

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
// EFFECTIVE SALARY DATE FILTER
// ==========================================

export const effectiveSalaryQuerySchema = z.object({

  as_of_date: z.iso.date().optional(),

}).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateSalaryStructureInput =
  z.infer<typeof createSalaryStructureSchema>;

export type SalaryStructureQueryInput =
  z.infer<typeof salaryStructureQuerySchema>;