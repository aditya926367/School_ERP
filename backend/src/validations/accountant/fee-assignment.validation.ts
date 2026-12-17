import { z } from "zod";

import { moneySchema } from "./fee-structure.validation";

export const feeAssignmentIdSchema = z.uuid();

const optionalFeeHeadsSchema = z.array(z.uuid())
  .max(100)
  .refine(
    (items) => new Set(items).size === items.length,
    "Duplicate optional fee heads are not allowed"
  )
  .default([]);

// ==========================================
// INDIVIDUAL ASSIGNMENT
// ==========================================

export const createFeeAssignmentSchema = z.object({
  student_id: z.uuid(),

  fee_structure_id: z.uuid(),

  optional_fee_head_ids: optionalFeeHeadsSchema,
}).strict();

// ==========================================
// BULK ASSIGNMENT
// ==========================================

export const bulkFeeAssignmentSchema = z.object({
  fee_structure_id: z.uuid(),

  section_id: z.uuid().optional(),

  student_ids: z.array(z.uuid())
    .min(1)
    .max(100)
    .refine(
      (items) => new Set(items).size === items.length,
      "Duplicate student IDs are not allowed"
    )
    .optional(),

  optional_fee_head_ids: optionalFeeHeadsSchema,
}).strict();

// ==========================================
// QUERY FILTERS
// ==========================================

export const feeAssignmentQuerySchema = z.object({
  student_id: z.uuid().optional(),

  fee_structure_id: z.uuid().optional(),

  academic_year_id: z.uuid().optional(),

  class_id: z.uuid().optional(),

  status: z.enum([
    "active",
    "inactive",
  ]).optional(),

  page: z.coerce.number()
    .int().min(1).max(1000000).default(1),

  limit: z.coerce.number()
    .int().min(1).max(100).default(20),
}).strict();

// ==========================================
// DISCOUNT REQUEST
// ==========================================

export const createDiscountSchema = z.object({
  discount_type: z.enum([
    "fixed",
    "percentage",
  ]),

  value: moneySchema.positive(),

  reason: z.string()
    .trim().min(3).max(2000),
}).strict().superRefine((data, ctx) => {
  if (
    data.discount_type === "percentage" &&
    data.value > 100
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["value"],
      message: "Percentage discount cannot exceed 100",
    });
  }
});

// ==========================================
// DISCOUNT DECISION
// ==========================================

export const discountDecisionSchema = z.object({
  status: z.enum([
    "approved",
    "rejected",
  ]),

  rejection_reason: z.string()
    .trim().min(3).max(2000)
    .optional(),
}).strict().refine(
  (data) =>
    data.status !== "rejected" ||
    Boolean(data.rejection_reason),

  "Rejection reason is required"
);

export type CreateFeeAssignmentInput =
  z.infer<typeof createFeeAssignmentSchema>;

export type BulkFeeAssignmentInput =
  z.infer<typeof bulkFeeAssignmentSchema>;

export type FeeAssignmentQueryInput =
  z.infer<typeof feeAssignmentQuerySchema>;

export type CreateDiscountInput =
  z.infer<typeof createDiscountSchema>;

export type DiscountDecisionInput =
  z.infer<typeof discountDecisionSchema>;