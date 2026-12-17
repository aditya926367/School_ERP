import { Router } from "express";

import {
  getAttendanceSectionsController,
  getSectionAttendanceController,
  markAttendanceController,
  getStudentAttendanceHistoryController,
  getChildAttendanceController,
} from "../../controllers/common/attendance.controller";

// Admin and teacher attendance routes

const router = Router();

// Teacher: sections they are class teacher of; admin: all active sections
router.get(
  "/my-sections",
  getAttendanceSectionsController
);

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