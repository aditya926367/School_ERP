
import { z } from "zod";

export const teacherDashboardQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),

  recent_limit: z.coerce.number()
    .int()
    .min(1)
    .max(30)
    .default(10),
}).strict();

export type TeacherDashboardQuery =
  z.infer<typeof teacherDashboardQuerySchema>;
