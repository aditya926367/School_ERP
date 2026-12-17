import { z } from "zod";

export const resultIdSchema = z.uuid();

export const resultQuerySchema = z.object({
  section_id: z.uuid().optional(),
}).strict();

export const personalResultQuerySchema = z.object({
  academic_year_id: z.uuid(),
}).strict();

export type ResultQueryInput =
  z.infer<typeof resultQuerySchema>;