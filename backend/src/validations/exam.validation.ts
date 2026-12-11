import { z } from "zod";

export const examIdSchema = z.uuid();

export const examStatusSchema = z.enum([
  "planned",
  "scheduled",
  "ongoing",
  "completed",
  "published",
]);

const timeSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "Time must be HH:mm"
);

const marksSchema = z.number()
  .min(0)
  .max(99999.99)
  .multipleOf(0.01);

const examFields = z.object({
  academic_year_id: z.uuid(),

  grading_scale_id: z.uuid(),

  name: z.string().trim().min(1).max(160),

  exam_type: z.string().trim().min(1).max(60),

  start_date: z.iso.date(),

  end_date: z.iso.date(),
}).strict();

export const createExamSchema = examFields.refine(
  (data) => data.end_date >= data.start_date,
  "End date cannot precede start date"
);

export const updateExamSchema = examFields
  .omit({
    academic_year_id: true,
  })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const examQuerySchema = z.object({
  academic_year_id: z.uuid(),

  status: examStatusSchema.optional(),

  search: z.string().trim().max(160).optional(),
}).strict();

export const createExamSubjectSchema = z.object({
  section_id: z.uuid(),

  subject_id: z.uuid(),

  max_marks: marksSchema.positive(),

  pass_marks: marksSchema,

  exam_date: z.iso.date(),

  start_time: timeSchema,

  end_time: timeSchema,

  room_no: z.string().trim().max(60)
    .nullable().optional(),

  instructions: z.string().trim().max(5000)
    .nullable().optional(),
}).strict().superRefine((data, ctx) => {
  if (data.pass_marks > data.max_marks) {
    ctx.addIssue({
      code: "custom",
      path: ["pass_marks"],
      message: "Pass marks cannot exceed maximum marks",
    });
  }

  if (data.end_time <= data.start_time) {
    ctx.addIssue({
      code: "custom",
      path: ["end_time"],
      message: "End time must be after start time",
    });
  }
});

export const examTransitionSchema = z.object({
  status: z.enum([
    "scheduled",
    "ongoing",
    "completed",
  ]),
}).strict();

// Omit academic_year_id to use the school's current academic year
export const personalExamQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),
}).strict();

export type CreateExamInput =
  z.infer<typeof createExamSchema>;

export type UpdateExamInput =
  z.infer<typeof updateExamSchema>;

export type ExamQueryInput =
  z.infer<typeof examQuerySchema>;

export type CreateExamSubjectInput =
  z.infer<typeof createExamSubjectSchema>;