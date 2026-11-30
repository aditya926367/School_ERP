import { z } from "zod";

export const idSchema = z.uuid();

export const birthDateSchema = z.iso.date().refine(
  (value) => value <= new Date().toISOString().slice(0, 10),
  "Date of birth cannot be in the future"
);

export const studentStatusSchema = z.enum([
  "active",
  "inactive",
  "transferred",
  "graduated",
]);

const studentFields = z.object({
  admission_no: z.string().trim().min(1).max(60),

  first_name: z.string().trim().min(1).max(100),

  last_name: z.string().trim().max(100).nullable().optional(),

  date_of_birth: birthDateSchema.nullable().optional(),

  gender: z.enum([
    "male",
    "female",
    "other",
  ]).nullable().optional(),

  campus_id: z.uuid().nullable().optional(),

  photo_file_id: z.uuid().nullable().optional(),

  status: studentStatusSchema.optional(),
}).strict();

export const enrollmentSchema = z.object({
  academic_year_id: z.uuid(),

  class_id: z.uuid(),

  section_id: z.uuid(),

  roll_no: z.string().trim().min(1).max(30)
    .nullable().optional(),
}).strict();

export const createStudentSchema = studentFields.extend({
  enrollment: enrollmentSchema.optional(),
});

export const updateStudentSchema = studentFields
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const updateEnrollmentSchema = z.object({
  class_id: z.uuid().optional(),

  section_id: z.uuid().optional(),

  roll_no: z.string().trim().min(1).max(30)
    .nullable().optional(),

  status: z.enum([
    "active",
    "inactive",
    "completed",
    "transferred",
  ]).optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field is required"
);

export const studentQuerySchema = z.object({
  search: z.string().trim().min(1).max(180).optional(),

  status: studentStatusSchema.optional(),

  campus_id: z.uuid().optional(),

  academic_year_id: z.uuid().optional(),

  class_id: z.uuid().optional(),

  section_id: z.uuid().optional(),

  page: z.coerce.number().int().min(1)
    .max(1000000).default(1),

  limit: z.coerce.number().int().min(1)
    .max(100).default(20),
}).strict();

export const guardianLinkSchema = z.object({
  guardian_id: z.uuid(),

  is_primary: z.boolean().default(false),
}).strict();

export const studentDocumentSchema = z.object({
  file_asset_id: z.uuid(),

  doc_type: z.string().trim().min(1).max(80)
    .nullable().optional(),

  title: z.string().trim().min(1).max(180)
    .nullable().optional(),
}).strict();

export type CreateStudentInput =
  z.infer<typeof createStudentSchema>;

export type UpdateStudentInput =
  z.infer<typeof updateStudentSchema>;

export type EnrollmentInput =
  z.infer<typeof enrollmentSchema>;

export type UpdateEnrollmentInput =
  z.infer<typeof updateEnrollmentSchema>;

export type StudentQueryInput =
  z.infer<typeof studentQuerySchema>;

export type GuardianLinkInput =
  z.infer<typeof guardianLinkSchema>;

export type StudentDocumentInput =
  z.infer<typeof studentDocumentSchema>;