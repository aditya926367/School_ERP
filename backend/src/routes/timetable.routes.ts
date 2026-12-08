import { Router } from "express";

import {
  getTimetableOptionsController,
  getTimetableController,
  getTimetableByIdController,
  createTimetableController,
  updateTimetableController,
  deleteTimetableController,
  getMyTeacherTimetableController,
  getChildTimetableController,
} from "../controllers/common/timetable.controller";

// ==========================================
// ADMIN ROUTES
// ==========================================

const router = Router();

// Dropdown data for the timetable form (must stay above "/:id")
router.get("/form-options", getTimetableOptionsController);

router.get("/", getTimetableController);

router.post("/", createTimetableController);

router.get("/:id", getTimetableByIdController);

router.patch("/:id", updateTimetableController);

router.delete("/:id", deleteTimetableController);

// ==========================================
// TEACHER ROUTES
// ==========================================

export const teacherTimetableRoutes = Router();

teacherTimetableRoutes.get(
  "/",
  getMyTeacherTimetableController
);

// ==========================================
// PARENT ROUTES
// ==========================================

export const parentTimetableRoutes = Router();

parentTimetableRoutes.get(
  "/children/:studentId",
  getChildTimetableController
);

export default router;