// Admin > Parents: parent records with a login for the parent dashboard
import { z } from "zod";

const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional()
    .transform((value) => (value ? value : null));

const studentIdsSchema = z.array(z.uuid()).min(1, "Choose at least one child").max(20)
  .refine((ids) => new Set(ids).size === ids.length, "A child is listed twice");

// New parent + children + (by default) a login
export const createParentAccountSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(100),
  last_name: optionalText(100),
  relationship: z.enum(["father", "mother", "guardian", "other"]),
  phone: z.string("Phone is required").trim().regex(/^\d{10}$/, "Phone number must be 10 digits"),
  alternate_phone: z.string().trim().regex(/^\d{10}$/, "Alternate phone must be 10 digits")
    .nullable().optional().or(z.literal("").transform(() => null)),
  email: z.email("Enter a valid email").max(254).nullable().optional()
    .or(z.literal("").transform(() => null)),
  occupation: optionalText(120),
  address: optionalText(2000),
  student_ids: studentIdsSchema,
  create_login: z.boolean().default(true),
}).strict();

// Login for a parent who has none (e.g. saved with a student's admission)
export const createParentLoginSchema = z.object({
  email: z.email("Enter a valid email").max(254).nullable().optional()
    .or(z.literal("").transform(() => null)),
}).strict();

export const linkChildrenSchema = z.object({
  student_ids: studentIdsSchema,
}).strict();

export const loginStatusSchema = z.object({
  status: z.enum(["active", "inactive"]),
}).strict();

export type CreateParentAccountInput = z.infer<typeof createParentAccountSchema>;
export type CreateParentLoginInput = z.infer<typeof createParentLoginSchema>;
export type LinkChildrenInput = z.infer<typeof linkChildrenSchema>;
export type LoginStatusInput = z.infer<typeof loginStatusSchema>;
