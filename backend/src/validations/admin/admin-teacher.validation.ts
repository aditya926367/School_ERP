import { z } from "zod";

// Validation for Admin > Teachers (/api/admin/teachers).
// A teacher = staff row (staff_type "teaching") + teacher_profiles row
//           + login account in users / user_roles (role "teacher").

export const teacherIdSchema = z.uuid();

export const teacherStatusSchema = z.enum([
  "active",
  "inactive",
  "on_leave",
]);

export const BLOOD_GROUPS = [
  "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-",
] as const;

export const EMPLOYMENT_TYPES = [
  "full_time",
  "part_time",
  "contract",
] as const;

// Fixed choices the backend accepts, with display labels.
// The form reads these from GET /api/admin/teachers/form-options.
export const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
] as const;

export const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "on_leave", label: "On Leave" },
] as const;

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
] as const;

// School-managed lists (staff_lookup_values) + subjects (subjects table)
export const LOOKUP_CATEGORIES = [
  "designation",
  "department",
  "qualification",
] as const;

export type LookupCategory = (typeof LOOKUP_CATEGORIES)[number];

export const optionCategorySchema = z.enum([
  ...LOOKUP_CATEGORIES,
  "subject",
]);

export const addOptionSchema = z.object({
  name: z.string().trim()
    .min(1, "Name is required")
    .max(120, "Name is too long")
    .transform((v) => v.replace(/\s+/g, " ")),
}).strict();

export type OptionCategory = z.infer<typeof optionCategorySchema>;

const today = () => new Date().toISOString().slice(0, 10);

// Empty strings from the form become null
const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().max(max).nullable().optional()
  );

const optionalDigits = (length: number, label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim()
      .regex(new RegExp(`^\\d{${length}}$`), `${label} must be ${length} digits`)
      .nullable().optional()
  );

// Photo from the camera: a small JPEG/PNG/WebP data URL
export const PHOTO_MAX_BYTES = 300 * 1024;

const photoSchema = z
  .string()
  .max(Math.ceil((PHOTO_MAX_BYTES * 4) / 3) + 64, "Photo is too large")
  .regex(
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/,
    "Photo must be a JPEG, PNG or WebP image"
  );

const teacherFields = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(100),
  last_name: z.string().trim().min(1, "Last name is required").max(100),

  gender: z.enum(["male", "female", "other"]),

  date_of_birth: z.iso.date().refine((value) => {
    const limit = new Date();
    limit.setFullYear(limit.getFullYear() - 18);
    return value <= limit.toISOString().slice(0, 10);
  }, "Teacher must be at least 18 years old"),

  blood_group: z.preprocess(
    (v) => (v === "" ? null : v),
    z.enum(BLOOD_GROUPS).nullable().optional()
  ),

  phone: z.string().trim().regex(/^\d{10}$/, "Phone number must be 10 digits"),
  email: z.email("Enter a valid email address").max(254)
    .transform((v) => v.trim().toLowerCase()),

  address: optionalText(2000),
  city: optionalText(100),
  state: optionalText(100),
  postal_code: optionalDigits(6, "PIN code"),
  emergency_contact_name: optionalText(150),
  emergency_contact_phone: optionalDigits(10, "Emergency phone"),

  designation: z.string().trim().min(1, "Designation is required").max(100),
  department: z.string().trim().min(1, "Department is required").max(100),

  subjects: z
    .array(z.string().trim().min(1).max(120))
    .min(1, "Select at least one subject")
    .max(30)
    .transform((list) => [...new Set(list)]),

  qualification: z.string().trim().min(1, "Qualification is required").max(200),

  experience_years: z.number().min(0).max(50).multipleOf(0.01),

  joining_date: z.iso.date().refine(
    (value) => value <= today(),
    "Joining date cannot be in the future"
  ),

  employment_type: z.enum(EMPLOYMENT_TYPES),

  // Section the teacher is class teacher of (null = none)
  class_teacher_section_id: z.uuid().nullable().optional(),

  status: teacherStatusSchema,

  // undefined = keep, null = remove, string = new photo
  photo: photoSchema.nullable().optional(),
});

// No defaults on teacherFields: in the update schema a missing field must
// mean "keep the current value", never "reset to default".
export const createTeacherSchema = teacherFields
  .extend({
    employment_type: z.enum(EMPLOYMENT_TYPES).default("full_time"),
    status: teacherStatusSchema.default("active"),
    // Optional login details; defaults: username = employee ID,
    // password = generated and returned once in the response.
    username: z.string().trim()
      .regex(/^[A-Za-z0-9._@-]{3,100}$/, "Username can use letters, numbers and . _ @ -")
      .optional(),
    password: z.string().min(8, "Password must be at least 8 characters").max(72).optional(),
  })
  .strict();

export const updateTeacherSchema = teacherFields
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const updateTeacherStatusSchema = z.object({
  status: teacherStatusSchema,
}).strict();

export const teacherQuerySchema = z.object({
  search: z.string().trim().min(1).max(180).optional(),
  status: teacherStatusSchema.optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  designation: z.string().trim().min(1).max(100).optional(),
  department: z.string().trim().min(1).max(100).optional(),
  subject: z.string().trim().min(1).max(120).optional(),

  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
}).strict();

export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;
export type TeacherQueryInput = z.infer<typeof teacherQuerySchema>;
export type TeacherStatus = z.infer<typeof teacherStatusSchema>;
