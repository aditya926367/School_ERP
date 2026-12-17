import { z } from "zod";

import {
  attendanceStatusSchema,
  attendanceDateSchema,
  attendanceRemarksSchema,
} from "../common/attendance.validation";

export const markStaffAttendanceSchema = z.object({
  attendance_date: attendanceDateSchema,

  records: z.array(
    z.object({
      staff_id: z.uuid(),

      status: attendanceStatusSchema,

      remarks: attendanceRemarksSchema,
    }).strict()
  )
    .min(1)
    .max(500)
    .refine(
      (records) =>
        new Set(records.map((item) => item.staff_id))
          .size === records.length,
      "Duplicate staff IDs are not allowed"
    ),
}).strict();

export const staffAttendanceQuerySchema = z.object({
  attendance_date: attendanceDateSchema,

  staff_type: z.enum([
    "teaching",
    "non_teaching",
  ]).optional(),

  campus_id: z.uuid().optional(),
}).strict();

export const staffAttendanceHistorySchema = z.object({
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

export type MarkStaffAttendanceInput =
  z.infer<typeof markStaffAttendanceSchema>;

export type StaffAttendanceQueryInput =
  z.infer<typeof staffAttendanceQuerySchema>;

export type StaffAttendanceHistoryInput =
  z.infer<typeof staffAttendanceHistorySchema>;