// Admin > Student Attendance
// Same register as the teacher's Mark Attendance page, but through the admin API
// (GET /api/admin/attendance/my-sections returns every active section).
import MarkAttendance from "../Teacher/MarkAttendance";

export default function StudentAttendance() {
  return <MarkAttendance portal="admin" />;
}
