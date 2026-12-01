import { z } from "zod";

export const userIdSchema = z.uuid();

const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(100)
  .regex(/^[a-zA-Z0-9._-]+$/, {
    message: "Invalid username format",
  })
  .transform((value) => value.toLowerCase());

const emailSchema = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());

const passwordSchema = z
  .string()
  .min(12, "Password must contain at least 12 characters")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password cannot exceed 72 bytes"
  );

const roleIdsSchema = z
  .array(z.uuid())
  .min(1, "At least one role is required")
  .max(20)
  .refine(
    (ids) => new Set(ids).size === ids.length,
    "Duplicate roles are not allowed"
  );

const userFields = z.object({
  username: usernameSchema,

  full_name: z.string().trim().min(1).max(180),

  email: emailSchema,

  phone: z.string().trim().max(30).nullable().optional(),

  campus_id: z.uuid().nullable().optional(),
}).strict();

// Create user
export const createUserSchema = userFields.extend({
  password: passwordSchema,
  role_ids: roleIdsSchema,
});

// Update user
export const updateUserSchema = userFields
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

// Update account status
export const updateUserStatusSchema = z.object({
  status: z.enum(["active", "inactive"]),
}).strict();

// Update user roles
export const updateUserRolesSchema = z.object({
  role_ids: roleIdsSchema,
}).strict();

// Reset password
export const resetUserPasswordSchema = z.object({
  password: passwordSchema,
}).strict();

// Search, filters and pagination
export const userQuerySchema = z.object({
  search: z.string().trim().min(1).max(180).optional(),

  status: z.enum(["active", "inactive"]).optional(),

  role_id: z.uuid().optional(),

  campus_id: z.uuid().optional(),

  page: z.coerce.number().int().min(1).max(1000000).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export type CreateUserInput = z.infer<
  typeof createUserSchema
>;

export type UpdateUserInput = z.infer<
  typeof updateUserSchema
>;

export type UserQueryInput = z.infer<
  typeof userQuerySchema
>;

export type UserStatus = z.infer<
  typeof updateUserStatusSchema
>["status"];