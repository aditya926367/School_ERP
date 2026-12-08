import { z } from "zod";

export const timetableIdSchema = z.uuid();

const timeSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "Time must be in HH:mm format"
);

export const periodTypeSchema = z.enum([
  "lecture",
  "practical",
  "break",
  "activity",
]);

const timetableFields = z.object({
  academic_year_id: z.uuid(),

  section_id: z.uuid(),

  day_of_week: z.number().int().min(1).max(7),

  period_no: z.number().int().min(1).max(30),

  subject_id: z.uuid().nullable().optional(),

  teacher_staff_id: z.uuid().nullable().optional(),

  start_time: timeSchema,

  end_time: timeSchema,

  room_no: z.string().trim().min(1).max(60)
    .nullable().optional(),

  period_type: periodTypeSchema,

  title: z.string().trim().min(1).max(120)
    .nullable().optional(),
}).strict();

export const createTimetableSchema =
  timetableFields.refine(
    (data) => data.end_time > data.start_time,
    {
      message: "End time must be after start time",
      path: ["end_time"],
    }
  );

export const updateTimetableSchema = timetableFields
  .omit({
    academic_year_id: true,
    section_id: true,
  })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

// Year defaults to the current one; no section = every section
export const timetableQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),

  section_id: z.uuid().optional(),

  day_of_week: z.coerce.number().int()
    .min(1).max(7).optional(),
}).strict();

// Year defaults to the current one
export const personalTimetableQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),

  day_of_week: z.coerce.number().int()
    .min(1).max(7).optional(),
}).strict();

export type CreateTimetableInput =
  z.infer<typeof createTimetableSchema>;

export type UpdateTimetableInput =
  z.infer<typeof updateTimetableSchema>;

export type TimetableQueryInput =
  z.infer<typeof timetableQuerySchema>;

export type PersonalTimetableQueryInput =
  z.infer<typeof personalTimetableQuerySchema>;