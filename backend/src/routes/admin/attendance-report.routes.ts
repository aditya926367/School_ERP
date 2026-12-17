
import { Router } from "express";

import {
  getAttendanceOverviewController,
  getClassAttendanceReportController,
  getStudentAttendanceReportController,
  getMonthlyAttendanceReportController,
  getLowAttendanceReportController,
  getStaffAttendanceReportController,
} from "../../controllers/admin/attendance-report.controller";

import {
  requireFeature,
} from "../../superAdminPortal/super-admin/middleware/feature-access.middleware";

const router = Router();

// ATTENDANCE_REPORTS is checked where this router is mounted.
// Student reports also need ATTENDANCE; the staff report needs STAFF_ATTENDANCE.
const studentAttendance = requireFeature("ATTENDANCE");
const staffAttendance = requireFeature("STAFF_ATTENDANCE");

router.get("/overview", studentAttendance, getAttendanceOverviewController);

router.get("/class-wise", studentAttendance, getClassAttendanceReportController);

router.get("/student-wise", studentAttendance, getStudentAttendanceReportController);

router.get("/monthly", studentAttendance, getMonthlyAttendanceReportController);

router.get("/low-attendance", studentAttendance, getLowAttendanceReportController);

router.get("/staff", staffAttendance, getStaffAttendanceReportController);

export default router;
