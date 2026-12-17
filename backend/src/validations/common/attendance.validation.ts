import { z } from "zod";

export const attendanceIdSchema = z.uuid();

export const attendanceStatusSchema = z.enum([
  "present",
  "absent",
  "late",
  "leave",
]);

export const attendanceDateSchema = z.iso.date();

export const attendanceRemarksSchema = z
  .string()
  .trim()
  .max(1000)
  .nullable()
  .optional();

export const markAttendanceSchema = z.object({
  academic_year_id: z.uuid(),

  section_id: z.uuid(),

  attendance_date: attendanceDateSchema,

  records: z.array(
    z.object({
      student_id: z.uuid(),

      status: attendanceStatusSchema,

      remarks: attendanceRemarksSchema,
    }).strict()
  )
    .min(1)
    .max(500)
    .refine(
      (records) =>
        new Set(records.map((item) => item.student_id))
          .size === records.length,
      "Duplicate student IDs are not allowed"
    ),
}).strict();

export const attendanceQuerySchema = z.object({
  academic_year_id: z.uuid(),

  section_id: z.uuid(),

  attendance_date: attendanceDateSchema,
}).strict();

export const attendanceHistorySchema = z.object({
  academic_year_id: z.uuid(),

  from_date: attendanceDateSchema,

  to_date: attendanceDateSchema,
}).strict().refine(
  (data) =>
    data.to_date >= data.from_date &&
    (
      Date.parse(data.to_date) -
      Date.parse(data.from_date)
    ) <= 365 * 86400000,
  "Invalid date range or range exceeds 366 days"
);

export type MarkAttendanceInput =
  z.infer<typeof markAttendanceSchema>;

export type AttendanceQueryInput =
  z.infer<typeof attendanceQuerySchema>;

export type AttendanceHistoryInput =
  z.infer<typeof attendanceHistorySchema>;