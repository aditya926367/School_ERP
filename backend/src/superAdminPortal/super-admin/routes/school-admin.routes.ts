import { Router } from "express";
import {
  getSchoolAdminsController,
  createSchoolAdminController,
  getSchoolAdminByIdController,
  updateSchoolAdminController,
  updateSchoolAdminStatusController,
  resetSchoolAdminPasswordController,
  revokeSchoolAdminSessionsController,
} from "../controllers/school-admin.controller";
const router = Router();
// Mounted after Super Admin authentication.
router.get("/", getSchoolAdminsController);
router.post("/", createSchoolAdminController);
router.get("/:id", getSchoolAdminByIdController);
router.patch("/:id", updateSchoolAdminController);
router.patch(
  "/:id/status",
  updateSchoolAdminStatusController
);
router.post(
  "/:id/reset-password",
  resetSchoolAdminPasswordController
);
router.post(
  "/:id/revoke-sessions",
  revokeSchoolAdminSessionsController
);
export default router;