import { z } from "zod";

export const holidayIdSchema = z.uuid();

const dateSchema = z.iso.date();

const holidayFields = z.object({
  title: z.string().trim().min(1).max(160),

  holiday_date: dateSchema,

  end_date: dateSchema.nullable().optional(),

  holiday_type: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .transform((value) => value.toLowerCase()),

  description: z.string().trim().max(2000).nullable().optional(),

  academic_year_id: z.uuid(),
}).strict();

export const createHolidaySchema = holidayFields
  .extend({
    holiday_type: holidayFields.shape.holiday_type.default("public"),
  })
  .refine(
    (data) => !data.end_date || data.end_date >= data.holiday_date,
    {
      message: "End date cannot be before holiday date",
      path: ["end_date"],
    }
  );

export const updateHolidaySchema = holidayFields
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const holidayQuerySchema = z
  .object({
    academic_year_id: z.uuid().optional(),

    holiday_type: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .transform((value) => value.toLowerCase())
      .optional(),

    from_date: dateSchema.optional(),

    to_date: dateSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      !data.from_date ||
      !data.to_date ||
      data.from_date <= data.to_date,
    {
      message: "Invalid date range",
    }
  );

export type CreateHolidayInput = z.infer<
  typeof createHolidaySchema
>;

export type UpdateHolidayInput = z.infer<
  typeof updateHolidaySchema
>;

export type HolidayQueryInput = z.infer<
  typeof holidayQuerySchema
>;
// Types offered by the Academic Calendar page (GET /holidays/options).
// holiday_type stays free text in the API, so older values still load.
export const HOLIDAY_TYPES = [
  { value: "public", label: "Public Holiday" },
  { value: "school", label: "School Holiday" },
  { value: "event", label: "Event" },
  { value: "exam", label: "Exam" },
  { value: "vacation", label: "Vacation" },
] as const;
