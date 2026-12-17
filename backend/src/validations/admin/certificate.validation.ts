
import { z } from "zod";

export const certificateIdSchema = z.uuid();

export const certificateTypeSchema = z.enum([
  "bonafide",
  "character",
  "transfer",
  "participation",
  "achievement",
  "custom",
]);

export const certificateStatusSchema = z.enum([
  "draft",
  "issued",
  "revoked",
]);

const templateFields = {
  title: z.string().trim().min(3).max(160),
  body_template: z.string().trim().min(10).max(20000),
};

export const createCertificateTemplateSchema = z.object({
  code: z.string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Za-z0-9_-]+$/)
    .transform(value => value.toUpperCase()),

  certificate_type: certificateTypeSchema,

  ...templateFields,
}).strict();

export const updateCertificateTemplateSchema =
  z.object(templateFields)
    .partial()
    .strict()
    .refine(
      data => Object.keys(data).length > 0,
      "At least one field is required"
    );

export const certificateTemplateStatusSchema = z.object({
  is_active: z.boolean(),
}).strict();

export const issueCertificateSchema = z.object({
  template_id: z.uuid(),
  student_id: z.uuid(),
  academic_year_id: z.uuid(),
  remarks: z.string().trim().max(2000).nullable().optional(),
}).strict();

export const updateCertificateSchema = z.object({
  remarks: z.string().trim().max(2000).nullable(),
}).strict();

export const revokeCertificateSchema = z.object({
  reason: z.string().trim().min(5).max(2000),
}).strict();

const paginationFields = {
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const certificateTemplateQuerySchema = z.object({
  certificate_type: certificateTypeSchema.optional(),
  active_only: z.enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),
  search: z.string().trim().max(160).optional(),
  ...paginationFields,
}).strict();

export const certificateQuerySchema = z.object({
  student_id: z.uuid().optional(),
  academic_year_id: z.uuid().optional(),
  certificate_type: certificateTypeSchema.optional(),
  status: certificateStatusSchema.optional(),
  search: z.string().trim().max(200).optional(),
  ...paginationFields,
}).strict();

export const personalCertificateQuerySchema = z.object({
  certificate_type: certificateTypeSchema.optional(),
  ...paginationFields,
}).strict();

export type CreateCertificateTemplateInput =
  z.infer<typeof createCertificateTemplateSchema>;

export type UpdateCertificateTemplateInput =
  z.infer<typeof updateCertificateTemplateSchema>;

export type CertificateTemplateQueryInput =
  z.infer<typeof certificateTemplateQuerySchema>;

export type IssueCertificateInput =
  z.infer<typeof issueCertificateSchema>;

export type CertificateQueryInput =
  z.infer<typeof certificateQuerySchema>;

export type PersonalCertificateQueryInput =
  z.infer<typeof personalCertificateQuerySchema>;
