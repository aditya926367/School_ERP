
import { z } from "zod";

export const awardIdSchema = z.uuid();

export const awardCategorySchema = z.enum([
  "academic",
  "sports",
  "cultural",
  "discipline",
  "leadership",
  "attendance",
  "competition",
  "other",
]);

export const achievementLevelSchema = z.enum([
  "school",
  "inter_school",
  "district",
  "state",
  "national",
  "international",
]);

export const awardStatusSchema = z.enum([
  "draft",
  "published",
  "archived",
]);

const awardFields = {
  title: z.string().trim().min(3).max(200),

  category: awardCategorySchema,

  description: z.string()
    .trim()
    .max(5000)
    .nullable()
    .optional(),

  award_date: z.iso.date(),

  achievement_level: achievementLevelSchema,

  position: z.string()
    .trim()
    .max(60)
    .nullable()
    .optional(),

  organized_by: z.string()
    .trim()
    .max(180)
    .nullable()
    .optional(),
};

export const createAwardSchema = z.object({
  student_id: z.uuid(),
  academic_year_id: z.uuid(),

  ...awardFields,

  achievement_level:
    achievementLevelSchema.default("school"),
}).strict();

export const updateAwardSchema =
  z.object(awardFields)
    .partial()
    .strict()
    .refine(
      data => Object.keys(data).length > 0,
      "At least one field is required"
    );

const paginationFields = {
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

export const awardQuerySchema = z.object({
  student_id: z.uuid().optional(),
  academic_year_id: z.uuid().optional(),
  category: awardCategorySchema.optional(),
  achievement_level: achievementLevelSchema.optional(),
  status: awardStatusSchema.optional(),

  search: z.string()
    .trim()
    .max(200)
    .optional(),

  ...paginationFields,
}).strict();

export const personalAwardQuerySchema = z.object({
  student_id: z.uuid().optional(),
  academic_year_id: z.uuid().optional(),
  category: awardCategorySchema.optional(),

  ...paginationFields,
}).strict();

export type CreateAwardInput =
  z.infer<typeof createAwardSchema>;

export type UpdateAwardInput =
  z.infer<typeof updateAwardSchema>;

export type AwardQueryInput =
  z.infer<typeof awardQuerySchema>;

export type PersonalAwardQueryInput =
  z.infer<typeof personalAwardQuerySchema>;
