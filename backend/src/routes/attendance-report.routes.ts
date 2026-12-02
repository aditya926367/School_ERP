
import { Router } from "express";

import {
  getAttendanceOverviewController,
  getClassAttendanceReportController,
  getStudentAttendanceReportController,
  getMonthlyAttendanceReportController,
  getLowAttendanceReportController,
  getStaffAttendanceReportController,
} from "../controllers/admin/attendance-report.controller";

const router = Router();

router.get("/overview", getAttendanceOverviewController);

router.get("/class-wise", getClassAttendanceReportController);

router.get("/student-wise", getStudentAttendanceReportController);

router.get("/monthly", getMonthlyAttendanceReportController);

router.get("/low-attendance", getLowAttendanceReportController);

router.get("/staff", getStaffAttendanceReportController);

export default router;
