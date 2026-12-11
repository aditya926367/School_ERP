import { z } from "zod";

// Longest range Attendance History returns in one request
export const ATTENDANCE_HISTORY_MAX_DAYS = 92;

// GET /api/teacher/attendance-history?from=YYYY-MM-DD&to=YYYY-MM-DD&section_id=
// Both dates optional: default is the last 30 days up to today.
export const attendanceHistoryQuerySchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    section_id: z.uuid().optional(),
  })
  .strict()
  .refine(q => !q.from || !q.to || q.from <= q.to, {
    message: "From date must be on or before To date",
    path: ["from"],
  });

export type AttendanceHistoryQuery = z.infer<typeof attendanceHistoryQuerySchema>;
