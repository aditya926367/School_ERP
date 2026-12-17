import { z } from "zod";

// ==========================================
// COMMON VALIDATION
// ==========================================

export const noticeIdSchema = z.uuid();

export const noticeTypeSchema = z.enum([
  "notice",
  "circular",
]);

export const noticeStatusSchema = z.enum([
  "draft",
  "published",
  "archived",
]);

export const noticePrioritySchema = z.enum([
  "normal",
  "important",
  "urgent",
]);

export const noticeAudienceSchema = z.enum([
  "all",
  "admin",
  "teacher",
  "student",
  "parent",
  "accountant",
  "librarian",
  "students_parents",
  "staff",
]);

// ==========================================
// NOTICE FIELDS
// ==========================================

const noticeFields = {

  title: z.string()
    .trim()
    .min(3)
    .max(200),

  body: z.string()
    .trim()
    .min(1)
    .max(30000),

  notice_type:
    noticeTypeSchema,

  target_audience:
    noticeAudienceSchema,

  priority:
    noticePrioritySchema,

  expires_at: z.iso.datetime({
    offset: true,
  })
    .nullable()
    .optional(),
};

// ==========================================
// CREATE NOTICE
// ==========================================

export const createNoticeSchema =
  z.object({

    ...noticeFields,

    notice_type:
      noticeTypeSchema.default("notice"),

    target_audience:
      noticeAudienceSchema.default("all"),

    priority:
      noticePrioritySchema.default("normal"),

    reference_no: z.string()
      .trim()
      .min(1)
      .max(80)
      .transform(
        (value) => value.toUpperCase()
      )
      .optional(),

  }).strict();

// ==========================================
// UPDATE NOTICE
// ==========================================

export const updateNoticeSchema =
  z.object(noticeFields)

    .omit({
      notice_type: true,
    })

    .partial()

    .strict()

    .refine(

      (data) =>
        Object.keys(data).length > 0,

      "At least one field is required"
    );

// ==========================================
// ATTACH DOCUMENT
// ==========================================

export const attachNoticeDocumentSchema =
  z.object({

    file_asset_id: z.uuid(),

    title: z.string()
      .trim()
      .min(1)
      .max(180)
      .nullable()
      .optional(),

  }).strict();

// ==========================================
// COMMON QUERY FIELDS
// ==========================================

const queryFields = {

  notice_type:
    noticeTypeSchema.optional(),

  priority:
    noticePrioritySchema.optional(),

  search: z.string()
    .trim()
    .max(200)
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
};

// ==========================================
// ADMIN NOTICE QUERY
// ==========================================

export const noticeQuerySchema =
  z.object({

    ...queryFields,

    status:
      noticeStatusSchema.optional(),

    target_audience:
      noticeAudienceSchema.optional(),

  }).strict();

// ==========================================
// RECIPIENT NOTICE QUERY
// ==========================================

export const noticeFeedQuerySchema =
  z.object(queryFields).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateNoticeInput =
  z.infer<typeof createNoticeSchema>;

export type UpdateNoticeInput =
  z.infer<typeof updateNoticeSchema>;

export type AttachNoticeDocumentInput =
  z.infer<typeof attachNoticeDocumentSchema>;

export type NoticeQueryInput =
  z.infer<typeof noticeQuerySchema>;

export type NoticeFeedQueryInput =
  z.infer<typeof noticeFeedQuerySchema>;