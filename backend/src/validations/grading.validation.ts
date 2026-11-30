import { z } from "zod";

export const gradingIdSchema = z.uuid();

export const gradeItemSchema = z.object({
  grade: z.string().trim().min(1).max(10)
    .transform((value) => value.toUpperCase()),

  min_percentage: z.number()
    .min(0).max(100).multipleOf(0.01),

  remarks: z.string().trim().max(200)
    .nullable().optional(),
}).strict();

const gradeItemsSchema = z.array(gradeItemSchema)
  .min(2)
  .max(30)
  .superRefine((items, ctx) => {
    const grades = new Set(
      items.map((item) => item.grade)
    );

    const thresholds = new Set(
      items.map((item) => item.min_percentage)
    );

    if (grades.size !== items.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate grades are not allowed",
      });
    }

    if (thresholds.size !== items.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate grade thresholds are not allowed",
      });
    }

    if (!thresholds.has(0)) {
      ctx.addIssue({
        code: "custom",
        message: "Grading scale must include a 0% threshold",
      });
    }
  });

export const createGradingSchema = z.object({
  name: z.string().trim().min(1).max(100),

  description: z.string().trim().max(2000)
    .nullable().optional(),

  items: gradeItemsSchema,
}).strict();

export const updateGradingSchema =
  createGradingSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const gradingStatusSchema = z.object({
  status: z.enum(["active", "inactive"]),
}).strict();

export type CreateGradingInput =
  z.infer<typeof createGradingSchema>;

export type UpdateGradingInput =
  z.infer<typeof updateGradingSchema>;