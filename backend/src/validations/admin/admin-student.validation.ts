import { z } from "zod";

// Validation for Admin > Students (/api/admin/student-records).
// A student = students row + current-year student_enrollments row
//           + father / mother in parents_guardians (linked by student_guardians).

export const studentRecordIdSchema = z.uuid();

export const STUDENT_GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
] as const;

export const STUDENT_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
] as const;

export const STUDENT_BLOOD_GROUPS = [
  "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-",
] as const;

const today = () => new Date().toISOString().slice(0, 10);

const blankToNull = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? null : v;

const optionalText = (max: number) =>
  z.preprocess(blankToNull, z.string().trim().max(max).nullable().optional());

const optionalPhone = z.preprocess(
  blankToNull,
  z.string().trim().regex(/^\d{10}$/, "Phone number must be 10 digits").nullable().optional()
);

const optionalEmail = z.preprocess(
  blankToNull,
  z.email("Enter a valid email address").max(254)
    .transform((v) => v.trim().toLowerCase())
    .nullable().optional()
);

// Father / mother (stored in parents_guardians). null = remove the link.
const parentSchema = z.object({
  name: z.string().trim().min(1, "Parent name is required").max(200),
  // Optional per parent; a new student needs it for at least one of father / mother
  phone: z.preprocess(
    blankToNull,
    z.string().trim().regex(/^\d{10}$/, "Parent phone must be 10 digits").nullable().optional()
  ),
  occupation: optionalText(120),
}).strict();

const studentFields = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(100),
  last_name: optionalText(100),

  // Optional: generated (ADM2026001...) when empty
  admission_no: z.preprocess(
    blankToNull,
    z.string().trim().max(60).nullable().optional()
  ),

  gender: z.enum(["male", "female", "other"]),

  date_of_birth: z.preprocess(
    blankToNull,
    z.iso.date().refine((v) => v <= today(), "Date of birth cannot be in the future")
      .nullable().optional()
  ),

  blood_group: z.preprocess(
    (v) => (v === "" ? null : v),
    z.enum(STUDENT_BLOOD_GROUPS).nullable().optional()
  ),

  admission_date: z.preprocess(
    blankToNull,
    z.iso.date().refine((v) => v <= today(), "Admission date cannot be in the future")
      .nullable().optional()
  ),

  phone: optionalPhone,
  email: optionalEmail,
  address: optionalText(2000),

  previous_result: optionalText(120),
  previous_percentage: z.number().min(0).max(100).nullable().optional(),

  status: z.enum(["active", "inactive"]),

  // Current academic year enrollment
  class_id: z.uuid("Select a class"),
  section_id: z.uuid("Select a section"),
  roll_no: optionalText(30),

  father: parentSchema.nullable().optional(),
  mother: parentSchema.nullable().optional(),
  guardian_email: optionalEmail,
});

// A new student: everything is required except last name, guardian email,
// previous academics and roll no. (the next one in the section is given when empty).
// Father's name, mother's name and father's phone are required; mother's phone
// and occupations are optional.
export const createStudentRecordSchema = studentFields
  .extend({
    status: z.enum(["active", "inactive"]).default("active"),
    date_of_birth: z.iso
      .date("Date of birth is required")
      .refine((v) => v <= today(), "Date of birth cannot be in the future"),
    blood_group: z.enum(STUDENT_BLOOD_GROUPS, "Select a blood group"),
    admission_date: z.iso
      .date("Admission date is required")
      .refine((v) => v <= today(), "Admission date cannot be in the future"),
    phone: z.string("Student phone is required").trim().regex(/^\d{10}$/, "Phone number must be 10 digits"),
    email: z
      .email("Enter a valid student email address")
      .max(254)
      .transform((v) => v.trim().toLowerCase()),
    address: z.string("Address is required").trim().min(1, "Address is required").max(2000),
  })
  .strict()
  .refine((data) => Boolean(data.father?.name), {
    message: "Father's name is required",
    path: ["father", "name"],
  })
  .refine((data) => Boolean(data.mother?.name), {
    message: "Mother's name is required",
    path: ["mother", "name"],
  })
  .refine((data) => Boolean(data.father?.phone), {
    message: "Father's phone number is required",
    path: ["father", "phone"],
  });

export const updateStudentRecordSchema = studentFields
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, "At least one field is required")
  .refine(
    (data) => (data.class_id === undefined) === (data.section_id === undefined),
    { message: "Send class and section together", path: ["section_id"] }
  );

export const studentRecordQuerySchema = z.object({
  search: z.string().trim().min(1).max(180).optional(),
  class_id: z.uuid().optional(),
  section_id: z.uuid().optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  status: z.enum(["active", "inactive", "transferred", "graduated"]).optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
}).strict();

// "+ Add" from the student form
export const addClassSchema = z.object({
  name: z.string().trim().min(1, "Class name is required").max(80),
}).strict();

export const addSectionSchema = z.object({
  class_id: z.uuid(),
  name: z.string().trim().min(1, "Section name is required").max(40),
  capacity: z.number().int().positive().max(1000).nullable().optional(),
}).strict();

export const addAcademicYearSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(40),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
}).strict().refine((d) => d.end_date > d.start_date, {
  message: "End date must be after start date",
  path: ["end_date"],
});

export type CreateStudentRecordInput = z.infer<typeof createStudentRecordSchema>;
export type UpdateStudentRecordInput = z.infer<typeof updateStudentRecordSchema>;
export type StudentRecordQueryInput = z.infer<typeof studentRecordQuerySchema>;
export type ParentInput = z.infer<typeof parentSchema>;
