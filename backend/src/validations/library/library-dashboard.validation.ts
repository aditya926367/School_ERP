import { z } from "zod";

export const libraryDashboardQuerySchema =
  z.object({

    month: z.iso.date()
      .refine(
        (value) => value.endsWith("-01"),
        "Month must use YYYY-MM-01 format"
      )
      .optional(),

    recent_limit: z.coerce.number()
      .int()
      .min(1)
      .max(50)
      .default(10),

  }).strict();

export type LibraryDashboardQueryInput =
  z.infer<typeof libraryDashboardQuerySchema>;