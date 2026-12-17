import { Router } from "express";

import {
  getTimetableOptionsController,
  getTimetableController,
  getTimetableByIdController,
  createTimetableController,
  updateTimetableController,
  deleteTimetableController,
  getMyTeacherTimetableController,
  getSchoolPeriodSlotsController,
  getChildTimetableController,
  getMyStudentTimetableController,
} from "../../controllers/common/timetable.controller";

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

// The school's periods (1..N with times) so the teacher sees free periods too
teacherTimetableRoutes.get(
  "/periods",
  getSchoolPeriodSlotsController
);

// ==========================================
// PARENT ROUTES
// ==========================================

export const parentTimetableRoutes = Router();

parentTimetableRoutes.get(
  "/children/:studentId",
  getChildTimetableController
);

// ==========================================
// STUDENT ROUTES (student comes from the login session)
// ==========================================

export const studentTimetableRoutes = Router();

studentTimetableRoutes.get("/", getMyStudentTimetableController);

export default router;