import { Router } from "express";

import {
  getAttendanceSectionsController,
  getSectionAttendanceController,
  markAttendanceController,
  getStudentAttendanceHistoryController,
  getChildAttendanceController,
  getMyAttendanceController,
} from "../controllers/common/attendance.controller";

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

// Student: own attendance (the student comes from the login session)

export const studentAttendanceRoutes = Router();

studentAttendanceRoutes.get(
  "/",
  getMyAttendanceController
);

export default router;