import { Router } from "express";

import {
  getStaffController,
  getStaffByIdController,
  createStaffController,
  updateStaffController,
  updateStaffStatusController,
  updateTeacherProfileController,
  assignClassTeacherController,
  assignTeacherSubjectController,
  getTeacherAssignmentsController,
} from "../../controllers/admin/teacher.controller";

const router = Router();

// Staff Management

router.get("/staff", getStaffController);

router.post("/staff", createStaffController);

router.get("/staff/:id", getStaffByIdController);

router.patch("/staff/:id", updateStaffController);

router.patch(
  "/staff/:id/status",
  updateStaffStatusController
);

// Teacher Profile

router.patch(
  "/staff/:id/teacher-profile",
  updateTeacherProfileController
);

// Teacher Assignments

router.patch(
  "/teacher-assignments/class-teacher",
  assignClassTeacherController
);

router.patch(
  "/teacher-assignments/subject",
  assignTeacherSubjectController
);

router.get(
  "/staff/:id/assignments",
  getTeacherAssignmentsController
);

export default router;