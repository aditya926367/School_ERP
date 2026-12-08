// ======================================================================
// ADD STAFF feature (non-teaching staff: accountant, librarian, driver...)
// All files of this feature:
//   Frontend page : frontend/src/pages/admin/addStaff.tsx      (route /admin/add-staff)
//   Frontend API  : frontend/api/addStaffApi.ts
//   Backend route : backend/src/routes/addStaff.routes.ts (API /api/admin/add-staff)
//   Controller    : backend/src/controllers/admin/addStaff.controller.ts
//   Service       : backend/src/services/addStaff.service.ts
//   Validation    : backend/src/validations/addStaff.validation.ts
// ======================================================================

import { z } from "zod";

// Validation for Admin > Staff (/api/admin/add-staff).
// Non-teaching staff (accountant, librarian, driver, peon, ...).
// A staff member = staff row (staff_type "non_teaching").
// Roles that have their own dashboard (accountant, librarian) also get a
// login account in users / user_roles with the matching role code.

export const staffIdSchema = z.uuid();

export const staffStatusSchema = z.enum([
  "active",
  "inactive",
  "on_leave",
]);

export const BLOOD_GROUPS = [
  "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-",
] as const;

// Fixed choices with display labels, sent to the Add Staff form
// by GET /api/admin/add-staff/form-options.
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

// Photo from the camera: a small JPEG/PNG/WebP data URL
export const PHOTO_MAX_BYTES = 300 * 1024;

// India: 28 states + 8 union territories (State dropdown on the Add Staff form)
export const INDIAN_STATES = [
  // States
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  // Union territories
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

// ----------------------------------------------------------------------
// Staff roles
// ----------------------------------------------------------------------
// 1) Login roles (fixed): they have their own dashboard in the app, so the
//    staff member gets a username + password. These stay in code because the
//    dashboards and permissions are built for exactly these role codes.
export const LOGIN_ROLES = [
  { value: "accountant", label: "Accountant" },
  { value: "librarian", label: "Librarian" },
] as const;

export type LoginRole = (typeof LOGIN_ROLES)[number]["value"];

// 2) Every other role (Driver, Peon, Cook, ...) is stored per school in the
//    database: table staff_lookup_values, category "staff_role". The admin
//    adds them with "+ Add new role" on the Add Staff form.
export const STAFF_ROLE_CATEGORY = "staff_role";

// A staff role sent by the form: "accountant" / "librarian", or the name of
// one of the school's roles from the database (e.g. "Driver").
export const staffRoleSchema = z.string().trim()
  .min(1, "Select a staff role")
  .max(100, "Role name is too long");

export type StaffRole = z.infer<typeof staffRoleSchema>;

export function loginRoleOf(role: string): LoginRole | null {
  const key = role.trim().toLowerCase();
  return LOGIN_ROLES.find((r) => r.value === key || r.label.toLowerCase() === key)?.value ?? null;
}

// POST /api/admin/add-staff/roles  { name }
export const addStaffRoleSchema = z.object({
  name: z.string().trim()
    .min(1, "Role name is required")
    .max(100, "Role name is too long")
    .transform((v) => v.replace(/\s+/g, " ")),
}).strict();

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

const optionalEmail = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.email("Enter a valid email address").max(254)
    .transform((v) => v.trim().toLowerCase())
    .nullable().optional()
);

const photoSchema = z
  .string()
  .max(Math.ceil((PHOTO_MAX_BYTES * 4) / 3) + 64, "Photo is too large")
  .regex(
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/,
    "Photo must be a JPEG, PNG or WebP image"
  );

const staffFields = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(100),
  last_name: optionalText(100),

  gender: z.enum(["male", "female", "other"]),

  date_of_birth: z.iso.date().refine((value) => {
    const limit = new Date();
    limit.setFullYear(limit.getFullYear() - 18);
    return value <= limit.toISOString().slice(0, 10);
  }, "Staff member must be at least 18 years old"),

  blood_group: z.preprocess(
    (v) => (v === "" ? null : v),
    z.enum(BLOOD_GROUPS).nullable().optional()
  ),

  phone: z.string().trim().regex(/^\d{10}$/, "Phone number must be 10 digits"),
  // Required for roles with a login (checked below)
  email: optionalEmail,

  address: optionalText(2000),
  city: optionalText(100),
  // Must be one of INDIAN_STATES (empty = not given)
  state: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.enum(INDIAN_STATES, { error: "Select a state from the list" }).nullable().optional()
  ),
  postal_code: optionalDigits(6, "PIN code"),
  emergency_contact_name: optionalText(150),
  emergency_contact_phone: optionalDigits(10, "Emergency phone"),

  department: optionalText(100),
  qualification: optionalText(200),

  joining_date: z.iso.date().refine(
    (value) => value <= today(),
    "Joining date cannot be in the future"
  ),

  status: staffStatusSchema,

  // undefined = keep, null = remove, string = new photo
  photo: photoSchema.nullable().optional(),
});

export const createStaffSchema = staffFields
  .extend({
    staff_role: staffRoleSchema,
    status: staffStatusSchema.default("active"),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (loginRoleOf(data.staff_role) && !data.email) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Email is required for staff who get a login account",
      });
    }
  });

// The role cannot change after creation (it decides the login account)
export const updateStaffSchema = staffFields
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const updateStaffStatusSchema = z.object({
  status: staffStatusSchema,
}).strict();

export const staffQuerySchema = z.object({
  search: z.string().trim().min(1).max(180).optional(),
  status: staffStatusSchema.optional(),
  staff_role: staffRoleSchema.optional(),
  gender: z.enum(["male", "female", "other"]).optional(),

  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
}).strict();

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;
export type StaffQueryInput = z.infer<typeof staffQuerySchema>;
export type StaffStatus = z.infer<typeof staffStatusSchema>;
