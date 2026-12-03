
import { z } from "zod";

export const platformIdSchema = z.uuid();

const usernameSchema = z.string()
  .trim()
  .min(3)
  .max(100)
  .regex(/^[A-Za-z0-9_.-]+$/)
  .transform(value => value.toLowerCase());

const passwordSchema = z.string()
  .min(12)
  .refine(
    value => Buffer.byteLength(value, "utf8") <= 72,
    "Password cannot exceed 72 bytes"
  );

const codeSchema = z.string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/)
  .transform(value => value.toUpperCase());

const pagination = {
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
};

export const superAdminLoginSchema = z.object({
  username: usernameSchema,

  password: z.string()
    .min(1)
    .max(256),
}).strict();

export const createOrganizationSchema = z.object({
  organization_code: codeSchema,

  name: z.string()
    .trim()
    .min(3)
    .max(160),
}).strict();

export const createSchoolSchema = z.object({
  organization_id: z.uuid(),

  school_code: codeSchema,

  name: z.string()
    .trim()
    .min(3)
    .max(200),

  email: z.email()
    .max(254)
    .optional(),

  phone: z.string()
    .trim()
    .max(30)
    .optional(),

  address: z.string()
    .trim()
    .max(2000)
    .optional(),

  admin: z.object({
    full_name: z.string()
      .trim()
      .min(3)
      .max(180),

    username: usernameSchema,

    email: z.email()
      .max(254)
      .transform(value => value.toLowerCase()),

    password: passwordSchema,
  }).strict(),
}).strict();

export const updateSchoolSchema = z.object({
  name: z.string()
    .trim()
    .min(3)
    .max(200)
    .optional(),

  email: z.email()
    .max(254)
    .nullable()
    .optional(),

  phone: z.string()
    .trim()
    .max(30)
    .nullable()
    .optional(),

  address: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),
}).strict().refine(
  value => Object.keys(value).length > 0,
  "At least one field is required"
);

export const schoolStatusSchema = z.object({
  status: z.enum([
    "active",
    "inactive",
  ]),
}).strict();

export const schoolQuerySchema = z.object({
  organization_id: z.uuid().optional(),

  status: z.enum([
    "active",
    "inactive",
  ]).optional(),

  search: z.string()
    .trim()
    .max(200)
    .optional(),

  ...pagination,
}).strict();

export const platformListQuerySchema = z.object({
  ...pagination,
}).strict();

export type SuperAdminLoginInput =
  z.infer<typeof superAdminLoginSchema>;

export type CreateOrganizationInput =
  z.infer<typeof createOrganizationSchema>;

export type CreateSchoolInput =
  z.infer<typeof createSchoolSchema>;

export type UpdateSchoolInput =
  z.infer<typeof updateSchoolSchema>;

export type SchoolQueryInput =
  z.infer<typeof schoolQuerySchema>;

export type PlatformListQueryInput =
  z.infer<typeof platformListQuerySchema>;
