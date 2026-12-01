import { z } from "zod";

export const homeworkIdSchema = z.uuid();

export const homeworkStatusSchema = z.enum([
  "draft",
  "published",
  "closed",
]);

export const submissionStatusSchema = z.enum([
  "pending",
  "submitted",
  "evaluated",
]);

const marksSchema = z.number()
  .min(0)
  .max(99999.99)
  .multipleOf(0.01);

const homeworkFields = z.object({
  academic_year_id: z.uuid(),

  section_id: z.uuid(),

  subject_id: z.uuid(),

  teacher_staff_id: z.uuid().optional(),

  title: z.string().trim().min(1).max(180),

  instructions: z.string().trim().max(10000)
    .nullable().optional(),

  assigned_date: z.iso.date(),

  due_date: z.iso.date()
    .nullable().optional(),

  max_marks: marksSchema.positive()
    .nullable().optional(),

  status: z.enum([
    "draft",
    "published",
  ]).default("draft"),
}).strict();

export const createHomeworkSchema =
  homeworkFields.refine(
    (data) =>
      !data.due_date ||
      data.due_date >= data.assigned_date,
    {
      message: "Due date cannot precede assigned date",
      path: ["due_date"],
    }
  );

export const updateHomeworkSchema = homeworkFields
  .omit({
    academic_year_id: true,
    section_id: true,
    subject_id: true,
    teacher_staff_id: true,
    status: true,
  })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const updateHomeworkStatusSchema = z.object({
  status: homeworkStatusSchema,
}).strict();

export const homeworkQuerySchema = z.object({
  academic_year_id: z.uuid(),

  section_id: z.uuid().optional(),

  subject_id: z.uuid().optional(),

  status: homeworkStatusSchema.optional(),

  search: z.string().trim().max(180).optional(),

  page: z.coerce.number().int()
    .min(1).max(1000000).default(1),

  limit: z.coerce.number().int()
    .min(1).max(100).default(20),
}).strict();

export const personalHomeworkQuerySchema = z.object({
  academic_year_id: z.uuid(),

  subject_id: z.uuid().optional(),
}).strict();

export const submitHomeworkSchema = z.object({
  submission_text: z.string()
    .trim().min(1).max(20000),
}).strict();

export const evaluateHomeworkSchema = z.object({
  marks: marksSchema.nullable().optional(),

  feedback: z.string().trim()
    .min(1).max(5000)
    .nullable().optional(),
}).strict().refine(
  (data) =>
    typeof data.marks === "number" ||
    Boolean(data.feedback),
  "Marks or feedback is required"
);

export const homeworkDocumentSchema = z.object({
  file_asset_id: z.uuid(),
}).strict();

export const linkStudentAccountSchema = z.object({
  user_id: z.uuid().nullable(),
}).strict();

export type CreateHomeworkInput =
  z.infer<typeof createHomeworkSchema>;

export type UpdateHomeworkInput =
  z.infer<typeof updateHomeworkSchema>;

export type HomeworkQueryInput =
  z.infer<typeof homeworkQuerySchema>;

export type PersonalHomeworkQueryInput =
  z.infer<typeof personalHomeworkQuerySchema>;

export type SubmitHomeworkInput =
  z.infer<typeof submitHomeworkSchema>;

export type EvaluateHomeworkInput =
  z.infer<typeof evaluateHomeworkSchema>;

export type HomeworkStatus =
  z.infer<typeof homeworkStatusSchema>;