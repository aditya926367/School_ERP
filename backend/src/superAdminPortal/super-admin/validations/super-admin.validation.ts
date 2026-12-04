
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

const organizationFields = {
  name: z.string().trim().min(3).max(200),
  organization_type_id: z.uuid(),
  contact_person: z.string().trim().min(2).max(180),
  email: z.email().max(254)
    .transform(value => value.toLowerCase()),
  phone: z.string().trim().min(7).max(30)
    .regex(/^[+0-9 ()-]+$/),
  address: z.string().trim().min(3).max(2000),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postal_code: z.string().trim()
    .regex(/^[1-9][0-9]{5}$/),
};
export const createOrganizationSchema = z.object({
  organization_code: codeSchema.optional(),
  ...organizationFields,
}).strict();
export const updateOrganizationSchema = z.object({
  ...organizationFields,
}).partial().strict().refine(
  value => Object.keys(value).length > 0,
  "At least one field is required"
);
export const organizationStatusSchema = z.object({
  status: z.enum(["active", "inactive"]),
}).strict();
export const organizationQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  status: z.enum([
    "active",
    "inactive",
  ]).optional(),
  ...pagination,
}).strict();
export type UpdateOrganizationInput =
  z.infer<typeof updateOrganizationSchema>;
export type OrganizationStatusInput =
  z.infer<typeof organizationStatusSchema>;
export type OrganizationQueryInput =
  z.infer<typeof organizationQuerySchema>;

const schoolProfileFields = {
  name: z.string().trim().min(3).max(200),
  school_type_id: z.uuid(),
  education_board_id: z.uuid(),
  legal_name: z.string()
    .trim().min(2).max(200)
    .nullable().optional(),
  affiliation_number: z.string()
    .trim().max(100)
    .nullable().optional(),
  contact_person: z.string()
    .trim().min(2).max(180),
  email: z.email().max(254)
    .transform(value => value.toLowerCase()),
  phone: z.string().trim()
    .min(7).max(30)
    .regex(/^[+0-9 ()-]+$/),
  website: z.url()
    .refine(
      value => /^https?:\/\//i.test(value),
      "Website must use HTTP or HTTPS"
    )
    .nullable().optional(),
  address: z.string()
    .trim().min(3).max(2000),
  city: z.string()
    .trim().min(2).max(100),
  state: z.string()
    .trim().min(2).max(100),
  postal_code: z.string()
    .trim().regex(/^[1-9][0-9]{5}$/),
};
export const createSchoolSchema = z.object({
  organization_id: z.uuid(),
  school_code: codeSchema.optional(),
  ...schoolProfileFields,
  admin: z.object({
    full_name: z.string()
      .trim().min(3).max(180),
    username: usernameSchema,
    email: z.email()
      .max(254)
      .transform(value => value.toLowerCase()),
    password: passwordSchema,
  }).strict(),
}).strict();
export const updateSchoolSchema = z.object({
  ...schoolProfileFields,
}).partial().strict().refine(
  value => Object.keys(value).length > 0,
  "At least one field is required"
);export const schoolStatusSchema = z.object({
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
