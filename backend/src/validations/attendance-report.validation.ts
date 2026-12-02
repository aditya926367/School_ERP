
import { z } from "zod";

const dateFields = {
  academic_year_id: z.uuid(),
  from_date: z.iso.date(),
  to_date: z.iso.date(),
};

const paginationFields = {
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const classFields = {
  class_id: z.uuid().optional(),
  section_id: z.uuid().optional(),
};

function validDateRange(data: {
  from_date: string;
  to_date: string;
}) {
  const from = new Date(data.from_date).getTime();
  const to = new Date(data.to_date).getTime();

  return (
    to >= from &&
    (to - from) / 86400000 <= 365
  );
}

export const attendanceReportQuerySchema = z.object({
  ...dateFields,
  ...classFields,
}).strict().refine(
  validDateRange,
  "Date range must be valid and cannot exceed 366 days"
);

export const studentAttendanceReportQuerySchema = z.object({
  ...dateFields,
  student_id: z.uuid(),
}).strict().refine(
  validDateRange,
  "Invalid attendance date range"
);

export const monthlyAttendanceReportQuerySchema = z.object({
  academic_year_id: z.uuid(),

  month: z.iso.date().refine(
    value => value.endsWith("-01"),
    "Use YYYY-MM-01 format"
  ),

  ...classFields,
}).strict();

export const lowAttendanceReportQuerySchema = z.object({
  ...dateFields,
  ...classFields,

  threshold: z.coerce.number()
    .min(0)
    .max(100)
    .optional(),

  ...paginationFields,
}).strict().refine(
  validDateRange,
  "Invalid attendance date range"
);

export const staffAttendanceReportQuerySchema = z.object({
  ...dateFields,

  staff_id: z.uuid().optional(),
  campus_id: z.uuid().optional(),

  staff_type: z.enum([
    "teaching",
    "non_teaching",
  ]).optional(),

  ...paginationFields,
}).strict().refine(
  validDateRange,
  "Invalid attendance date range"
);

export type AttendanceReportQuery =
  z.infer<typeof attendanceReportQuerySchema>;

export type StudentAttendanceReportQuery =
  z.infer<typeof studentAttendanceReportQuerySchema>;

export type MonthlyAttendanceReportQuery =
  z.infer<typeof monthlyAttendanceReportQuerySchema>;

export type LowAttendanceReportQuery =
  z.infer<typeof lowAttendanceReportQuerySchema>;

export type StaffAttendanceReportQuery =
  z.infer<typeof staffAttendanceReportQuerySchema>;
