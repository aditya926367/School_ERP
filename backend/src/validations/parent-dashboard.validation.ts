
import { z } from "zod";

export const parentDashboardQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),

  student_id: z.uuid().optional(),

  recent_limit: z.coerce.number()
    .int()
    .min(1)
    .max(30)
    .default(10),
}).strict();

export type ParentDashboardQuery =
  z.infer<typeof parentDashboardQuerySchema>;
