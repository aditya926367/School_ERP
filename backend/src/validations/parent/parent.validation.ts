import { z } from "zod";

export const parentIdSchema = z.uuid();

const parentFields = z.object({
  first_name: z.string().trim().min(1).max(100),

  last_name: z.string().trim().max(100)
    .nullable().optional(),

  relationship: z.enum([
    "father",
    "mother",
    "guardian",
    "other",
  ]).nullable().optional(),

  phone: z.string().trim().min(7).max(30),

  alternate_phone: z.string().trim().min(7).max(30)
    .nullable().optional(),

  email: z.email().max(254)
    .nullable().optional(),

  occupation: z.string().trim().max(120)
    .nullable().optional(),

  address: z.string().trim().max(2000)
    .nullable().optional(),

  user_id: z.uuid().nullable().optional(),
}).strict();

export const createParentSchema = parentFields;

export const updateParentSchema = parentFields
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const parentQuerySchema = z.object({
  search: z.string().trim().min(1).max(180).optional(),

  student_id: z.uuid().optional(),

  // Admin > Parents: only parents with / without a dashboard login
  login: z.enum(["with", "without"]).optional(),

  relationship: z.enum([
    "father",
    "mother",
    "guardian",
    "other",
  ]).optional(),

  page: z.coerce.number().int()
    .min(1).max(1000000).default(1),

  limit: z.coerce.number().int()
    .min(1).max(100).default(20),
}).strict();

export const guardianDocumentSchema = z.object({
  file_asset_id: z.uuid(),

  doc_type: z.string().trim().min(1).max(80)
    .nullable().optional(),
}).strict();

export type CreateParentInput =
  z.infer<typeof createParentSchema>;

export type UpdateParentInput =
  z.infer<typeof updateParentSchema>;

export type ParentQueryInput =
  z.infer<typeof parentQuerySchema>;

export type GuardianDocumentInput =
  z.infer<typeof guardianDocumentSchema>;