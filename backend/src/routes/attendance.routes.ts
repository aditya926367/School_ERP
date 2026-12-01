import { Router } from "express";

import {
  getSectionAttendanceController,
  markAttendanceController,
  getStudentAttendanceHistoryController,
  getChildAttendanceController,
} from "../controllers/common/attendance.controller";

// Admin and teacher attendance routes

const router = Router();

router.get(
  "/section",
  getSectionAttendanceController
);

router.post(
  "/bulk",
  markAttendanceController
);

router.get(
  "/students/:studentId/history",
  getStudentAttendanceHistoryController
);

// Separate parent attendance router

export const parentAttendanceRoutes = Router();

parentAttendanceRoutes.get(
  "/children/:studentId",
  getChildAttendanceController
);

export default router;