import { z } from "zod";

export const staffIdSchema = z.uuid();

export const staffTypeSchema = z.enum([
  "teaching",
  "non_teaching",
]);

export const staffStatusSchema = z.enum([
  "active",
  "inactive",
]);

const birthDateSchema = z.iso.date().refine(
  (value) => value <= new Date().toISOString().slice(0, 10),
  "Date of birth cannot be in the future"
);

const staffFields = z.object({
  staff_code: z.string().trim().min(1).max(60),

  first_name: z.string().trim().min(1).max(100),

  last_name: z.string().trim().max(100)
    .nullable().optional(),

  staff_type: staffTypeSchema,

  designation: z.string().trim().max(100)
    .nullable().optional(),

  department: z.string().trim().max(100)
    .nullable().optional(),

  email: z.email().max(254)
    .nullable().optional(),

  phone: z.string().trim().max(30)
    .nullable().optional(),

  gender: z.enum(["male", "female", "other"])
    .nullable().optional(),

  date_of_birth: birthDateSchema
    .nullable().optional(),

  joining_date: z.iso.date()
    .nullable().optional(),

  qualification: z.string().trim().max(200)
    .nullable().optional(),

  address: z.string().trim().max(2000)
    .nullable().optional(),

  campus_id: z.uuid().nullable().optional(),

  user_id: z.uuid().nullable().optional(),

  photo_file_id: z.uuid().nullable().optional(),
}).strict();

export const teacherProfileSchema = z.object({
  teaching_experience_years: z.number()
    .min(0).max(80).multipleOf(0.01)
    .nullable().optional(),

  employment_notes: z.string().trim().max(2000)
    .nullable().optional(),
}).strict();

export const createStaffSchema = staffFields.extend({
  teacher_profile: teacherProfileSchema.optional(),
}).refine(
  (data) =>
    data.staff_type === "teaching" ||
    !data.teacher_profile,
  {
    message: "Teacher profile requires teaching staff",
    path: ["teacher_profile"],
  }
);

export const updateStaffSchema = staffFields
  .omit({ staff_type: true })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const updateStaffStatusSchema = z.object({
  status: staffStatusSchema,
}).strict();

export const updateTeacherProfileSchema =
  teacherProfileSchema.refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const assignClassTeacherSchema = z.object({
  section_id: z.uuid(),
  staff_id: z.uuid().nullable(),
}).strict();

export const assignTeacherSubjectSchema = z.object({
  class_subject_id: z.uuid(),
  staff_id: z.uuid().nullable(),
}).strict();

export const staffQuerySchema = z.object({
  search: z.string().trim().min(1).max(180).optional(),

  staff_type: staffTypeSchema.optional(),

  status: staffStatusSchema.optional(),

  department: z.string().trim().max(100).optional(),

  campus_id: z.uuid().optional(),

  page: z.coerce.number().int()
    .min(1).max(1000000).default(1),

  limit: z.coerce.number().int()
    .min(1).max(100).default(20),
}).strict();

export type CreateStaffInput =
  z.infer<typeof createStaffSchema>;

export type UpdateStaffInput =
  z.infer<typeof updateStaffSchema>;

export type StaffQueryInput =
  z.infer<typeof staffQuerySchema>;

export type StaffStatus =
  z.infer<typeof staffStatusSchema>;

export type TeacherProfileInput =
  z.infer<typeof teacherProfileSchema>;