import { Router } from "express";

import {
  getStaffAttendanceController,
  markStaffAttendanceController,
  getStaffAttendanceHistoryController,
} from "../../controllers/admin/staff-attendance.controller";

const router = Router();

router.get(
  "/",
  getStaffAttendanceController
);

router.post(
  "/bulk",
  markStaffAttendanceController
);

router.get(
  "/:staffId/history",
  getStaffAttendanceHistoryController
);

export default router;