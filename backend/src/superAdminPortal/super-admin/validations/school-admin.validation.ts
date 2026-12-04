import { z } from "zod";
const username = z.string()
  .trim()
  .min(3)
  .max(100)
  .regex(/^[A-Za-z0-9_.-]+$/)
  .transform(value => value.toLowerCase());
const password = z.string()
  .min(12)
  .refine(
    value => Buffer.byteLength(value, "utf8") <= 72,
    "Password cannot exceed 72 bytes"
  );
const profileFields = {
  full_name: z.string().trim().min(3).max(180),
  username,
  email: z.email().max(254)
    .transform(value => value.toLowerCase()),
  phone: z.string().trim().min(7).max(30)
    .regex(/^[+0-9 ()-]+$/)
    .nullable().optional(),
  campus_id: z.uuid().nullable().optional(),
};
export const createSchoolAdminSchema = z.object({
  school_id: z.uuid(),
  ...profileFields,
  password,
}).strict();
export const updateSchoolAdminSchema = z.object({
  ...profileFields,
}).partial().strict().refine(
  value => Object.keys(value).length > 0,
  "At least one field is required"
);
export const schoolAdminStatusSchema = z.object({
  status: z.enum(["active", "inactive"]),
}).strict();
export const resetSchoolAdminPasswordSchema = z.object({
  password,
}).strict();
export const schoolAdminQuerySchema = z.object({
  school_id: z.uuid().optional(),
  search: z.string().trim().max(200).optional(),
  status: z.enum([
    "active",
    "inactive",
  ]).optional(),
  page: z.coerce.number()
    .int().min(1).max(1000000).default(1),
  limit: z.coerce.number()
    .int().min(1).max(100).default(20),
}).strict();
export type CreateSchoolAdminInput =
  z.infer<typeof createSchoolAdminSchema>;
export type UpdateSchoolAdminInput =
  z.infer<typeof updateSchoolAdminSchema>;
export type SchoolAdminQueryInput =
  z.infer<typeof schoolAdminQuerySchema>;