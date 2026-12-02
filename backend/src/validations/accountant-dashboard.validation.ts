import { z } from "zod";

export const accountantDashboardQuerySchema = z.object({

  academic_year_id: z.uuid().optional(),

  month: z.string()
    .regex(
      /^\d{4}-(0[1-9]|1[0-2])-01$/,
      "Month must be in YYYY-MM-01 format"
    )
    .refine(
      (value) => z.iso.date().safeParse(value).success,
      "Invalid month"
    )
    .optional(),

  recent_limit: z.coerce.number()
    .int()
    .min(1)
    .max(50)
    .default(10),

}).strict();

export type AccountantDashboardQuery =
  z.infer<typeof accountantDashboardQuerySchema>;