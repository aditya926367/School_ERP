import { z } from "zod";

import { moneySchema } from "./fee-structure.validation";

export const editRequestIdSchema = z.uuid();

export const editRequestStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "cancelled",
  "used",
  "expired",
]);

export const editRequestQuerySchema = z.object({
  status: editRequestStatusSchema.optional(),
  fee_structure_id: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
}).strict();

export const createEditRequestSchema = z.object({
  reason: z.string().trim().min(3, "Write a reason for the change").max(1000),
}).strict();

export const decideEditRequestSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(1000).nullable().optional(),
}).strict();

export const updateAmountsSchema = z.object({
  items: z.array(
    z.object({
      fee_head_id: z.uuid(),
      amount: moneySchema,
    }).strict()
  ).min(1).max(100),
}).strict();

export type EditRequestQueryInput = z.infer<typeof editRequestQuerySchema>;
export type CreateEditRequestInput = z.infer<typeof createEditRequestSchema>;
export type DecideEditRequestInput = z.infer<typeof decideEditRequestSchema>;
export type UpdateAmountsInput = z.infer<typeof updateAmountsSchema>;
