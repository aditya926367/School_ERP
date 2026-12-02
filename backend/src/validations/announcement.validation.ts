import { z } from "zod";

export const announcementIdSchema = z.uuid();

// ==========================================
// ANNOUNCEMENT AUDIENCE
// ==========================================

export const announcementAudienceSchema =
  z.enum([
    "all",
    "admin",
    "teacher",
    "student",
    "parent",
    "accountant",
    "librarian",
    "students_parents",
  ]);

// ==========================================
// PRIORITY
// ==========================================

export const announcementPrioritySchema =
  z.enum([
    "normal",
    "important",
    "urgent",
  ]);

// ==========================================
// STATUS
// ==========================================

export const announcementStatusSchema =
  z.enum([
    "draft",
    "published",
    "archived",
  ]);

// ==========================================
// COMMON FIELDS
// ==========================================

const announcementFields = {

  title: z.string()
    .trim()
    .min(3)
    .max(200),

  content: z.string()
    .trim()
    .min(1)
    .max(20000),

  target_audience:
    announcementAudienceSchema,

  priority:
    announcementPrioritySchema,

  academic_year_id: z.uuid()
    .nullable()
    .optional(),

  class_id: z.uuid()
    .nullable()
    .optional(),

  section_id: z.uuid()
    .nullable()
    .optional(),

  expires_at: z.iso.datetime({
    offset: true,
  })
    .nullable()
    .optional(),
};

// ==========================================
// CREATE ANNOUNCEMENT
// ==========================================

export const createAnnouncementSchema =
  z.object({

    ...announcementFields,

    target_audience:
      announcementAudienceSchema.default("all"),

    priority:
      announcementPrioritySchema.default("normal"),

  }).strict();

// ==========================================
// UPDATE ANNOUNCEMENT
// ==========================================

export const updateAnnouncementSchema =
  z.object(announcementFields)

    .partial()

    .strict()

    .refine(

      (data) => Object.keys(data).length > 0,

      "At least one field is required"
    );

// ==========================================
// MANAGEMENT LIST FILTERS
// ==========================================

export const announcementQuerySchema =
  z.object({

    status:
      announcementStatusSchema.optional(),

    target_audience:
      announcementAudienceSchema.optional(),

    priority:
      announcementPrioritySchema.optional(),

    academic_year_id: z.uuid().optional(),

    class_id: z.uuid().optional(),

    section_id: z.uuid().optional(),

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

  }).strict();

// ==========================================
// PERSONAL ANNOUNCEMENT FEED
// ==========================================

export const announcementFeedQuerySchema =
  z.object({

    priority:
      announcementPrioritySchema.optional(),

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

  }).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateAnnouncementInput =
  z.infer<typeof createAnnouncementSchema>;

export type UpdateAnnouncementInput =
  z.infer<typeof updateAnnouncementSchema>;

export type AnnouncementQueryInput =
  z.infer<typeof announcementQuerySchema>;

export type AnnouncementFeedQueryInput =
  z.infer<typeof announcementFeedQuerySchema>;