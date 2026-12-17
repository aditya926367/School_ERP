import { z } from "zod";
import { BORROW_LIMIT_MAX } from "../../services/library-policy";

export const libraryMemberIdSchema = z.uuid();

export const memberTypeSchema = z.enum([
  "student",
  "staff",
]);

export const memberStatusSchema = z.enum([
  "active",
  "inactive",
  "suspended",
]);

// Upper bound is the staff maximum; the service also checks the
// member-type maximum (students 50, staff 100: see library-policy.ts).
const borrowingLimitSchema = z.number()
  .int()
  .min(1)
  .max(BORROW_LIMIT_MAX.staff);

const commonFields = {

  member_code: z.string()
    .trim()
    .min(1)
    .max(60)
    .transform((value) => value.toUpperCase())
    .optional(),

  borrowing_limit: borrowingLimitSchema.optional(),

  remarks: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),
};

// ==========================================
// CREATE MEMBERSHIP
// ==========================================

export const createLibraryMemberSchema =
  z.discriminatedUnion("member_type", [

    z.object({

      member_type: z.literal("student"),

      student_id: z.uuid(),

      ...commonFields,

    }).strict(),

    z.object({

      member_type: z.literal("staff"),

      staff_id: z.uuid(),

      ...commonFields,

    }).strict(),

  ]);

// ==========================================
// UPDATE MEMBERSHIP
// ==========================================

export const updateLibraryMemberSchema =
  z.object({

    borrowing_limit:
      borrowingLimitSchema.optional(),

    remarks: z.string()
      .trim()
      .max(2000)
      .nullable()
      .optional(),

  }).strict().refine(

    (data) => Object.keys(data).length > 0,

    "At least one field is required"
  );

// ==========================================
// UPDATE MEMBER STATUS
// ==========================================

export const updateMemberStatusSchema =
  z.object({

    status: memberStatusSchema,

    remarks: z.string()
      .trim()
      .min(3)
      .max(2000),

  }).strict();

// ==========================================
// LIST FILTERS
// ==========================================

export const libraryMemberQuerySchema =
  z.object({

    member_type:
      memberTypeSchema.optional(),

    status:
      memberStatusSchema.optional(),

    student_id: z.uuid().optional(),

    staff_id: z.uuid().optional(),

    search: z.string()
      .trim()
      .max(120)
      .optional(),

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

  }).strict();

// ==========================================
// FIND STUDENT / STAFF FOR MEMBERSHIP
// ==========================================

// code = student admission number or staff code
export const memberCandidateQuerySchema =
  z.object({

    member_type: memberTypeSchema,

    code: z.string()
      .trim()
      .min(1)
      .max(60),

  }).strict();

// Search students / teachers by name or code (Add Member form).
export const memberCandidateSearchSchema =
  z.object({

    member_type: memberTypeSchema,

    search: z.string()
      .trim()
      .max(100)
      .optional(),

    page: z.coerce.number()
      .int()
      .min(1)
      .default(1),

    limit: z.coerce.number()
      .int()
      .min(1)
      .max(50)
      .default(10),

  }).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateLibraryMemberInput =
  z.infer<typeof createLibraryMemberSchema>;

export type UpdateLibraryMemberInput =
  z.infer<typeof updateLibraryMemberSchema>;

export type UpdateMemberStatusInput =
  z.infer<typeof updateMemberStatusSchema>;

export type LibraryMemberQueryInput =
  z.infer<typeof libraryMemberQuerySchema>;
export type MemberCandidateQueryInput =
  z.infer<typeof memberCandidateQuerySchema>;

export type MemberCandidateSearchInput =
  z.infer<typeof memberCandidateSearchSchema>;
