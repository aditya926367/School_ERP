import { z } from "zod";

export const feeIdSchema = z.uuid();

export const feeStatusSchema = z.enum([
  "active",
  "inactive",
]);

export const feeFrequencySchema = z.enum([
  "monthly",
  "quarterly",
  "half_yearly",
  "yearly",
  "one_time",
]);

export const moneySchema = z.number()
  .min(0)
  .max(9999999999.99)
  .multipleOf(0.01);

// ==========================================
// FEE HEAD VALIDATION
// ==========================================

const feeHeadFields = z.object({
  name: z.string()
    .trim()
    .min(1)
    .max(100),

  code: z.string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform((value) => value.toUpperCase()),

  description: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

  is_optional: z.boolean().default(false),
}).strict();

export const createFeeHeadSchema =
  feeHeadFields;

export const updateFeeHeadSchema =
  feeHeadFields
    .omit({ code: true })
    .partial()
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field is required"
    );

export const feeHeadQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),

  status: feeStatusSchema.optional(),

  page: z.coerce.number()
    .int().min(1).max(1000000).default(1),

  limit: z.coerce.number()
    .int().min(1).max(100).default(20),
}).strict();

export const updateFeeStatusSchema = z.object({
  status: feeStatusSchema,
}).strict();

// ==========================================
// FEE STRUCTURE VALIDATION
// ==========================================

export const feeStructureItemSchema = z.object({
  fee_head_id: z.uuid(),

  amount: moneySchema,
}).strict();

const feeStructureItemsSchema = z.array(
  feeStructureItemSchema
)
  .min(1)
  .max(100)
  .refine(
    (items) =>
      new Set(
        items.map((item) => item.fee_head_id)
      ).size === items.length,

    "Duplicate fee heads are not allowed"
  );

export const createFeeStructureSchema = z.object({
  academic_year_id: z.uuid(),

  class_id: z.uuid(),

  name: z.string().trim().min(1).max(140),

  description: z.string()
    .trim().max(2000)
    .nullable().optional(),

  frequency: feeFrequencySchema,

  due_day: z.number()
    .int().min(1).max(31)
    .nullable().optional(),

  items: feeStructureItemsSchema,
}).strict();

// Add more fee heads to an existing structure (one structure per class + year)
export const addFeeStructureItemsSchema = z.object({
  items: feeStructureItemsSchema,
}).strict();

export type AddFeeStructureItemsInput =
  z.infer<typeof addFeeStructureItemsSchema>;

export const updateFeeStructureSchema = z.object({
  name: z.string().trim().min(1).max(140)
    .optional(),

  description: z.string()
    .trim().max(2000)
    .nullable().optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field is required"
);

export const feeStructureQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),

  class_id: z.uuid().optional(),

  frequency: feeFrequencySchema.optional(),

  status: feeStatusSchema.optional(),

  search: z.string().trim().max(140).optional(),

  page: z.coerce.number()
    .int().min(1).max(1000000).default(1),

  limit: z.coerce.number()
    .int().min(1).max(100).default(20),
}).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateFeeHeadInput =
  z.infer<typeof createFeeHeadSchema>;

export type UpdateFeeHeadInput =
  z.infer<typeof updateFeeHeadSchema>;

export type FeeHeadQueryInput =
  z.infer<typeof feeHeadQuerySchema>;

export type CreateFeeStructureInput =
  z.infer<typeof createFeeStructureSchema>;

export type UpdateFeeStructureInput =
  z.infer<typeof updateFeeStructureSchema>;

export type FeeStructureQueryInput =
  z.infer<typeof feeStructureQuerySchema>;

export type FeeStatus =
  z.infer<typeof feeStatusSchema>;

  