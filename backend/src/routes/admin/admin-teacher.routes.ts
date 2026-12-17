import { Router } from "express";

import {
  getTeachersController,
  getTeacherByIdController,
  getTeacherPhotoController,
  createTeacherController,
  updateTeacherController,
  updateTeacherStatusController,
  resetTeacherPasswordController,
  deleteTeacherController,
  getTeacherFormOptionsController,
  addTeacherOptionController,
} from "../../controllers/admin/admin-teacher.controller";

// Mounted at /api/admin/teachers (admin only)
const router = Router();

router.get("/", getTeachersController);
router.post("/", createTeacherController);

// Dropdown data (must stay above "/:id")
router.get("/form-options", getTeacherFormOptionsController);
router.post("/form-options/:category", addTeacherOptionController);

router.get("/:id", getTeacherByIdController);
router.patch("/:id", updateTeacherController);
router.delete("/:id", deleteTeacherController);

router.get("/:id/photo", getTeacherPhotoController);
router.patch("/:id/status", updateTeacherStatusController);
router.post("/:id/reset-password", resetTeacherPasswordController);

export default router;
