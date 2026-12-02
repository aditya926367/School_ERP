
import { z } from "zod";

const paginationFields = {
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const academicOverviewQuerySchema = z.object({
  academic_year_id: z.uuid(),
}).strict();

export const academicPerformanceQuerySchema = z.object({
  academic_year_id: z.uuid(),
  exam_id: z.uuid(),
  class_id: z.uuid().optional(),
  section_id: z.uuid().optional(),
}).strict();

export const studentPerformanceQuerySchema = z.object({
  academic_year_id: z.uuid(),
  exam_id: z.uuid(),
  student_id: z.uuid(),
}).strict();

export const rankReportQuerySchema =
  academicPerformanceQuerySchema.extend({
    ...paginationFields,
  });

export type AcademicOverviewQuery =
  z.infer<typeof academicOverviewQuerySchema>;

export type AcademicPerformanceQuery =
  z.infer<typeof academicPerformanceQuerySchema>;

export type StudentPerformanceQuery =
  z.infer<typeof studentPerformanceQuerySchema>;

export type RankReportQuery =
  z.infer<typeof rankReportQuerySchema>;
