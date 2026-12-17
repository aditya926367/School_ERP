// ======================================================================
// ADD STAFF feature (non-teaching staff: accountant, librarian, driver...)
// All files of this feature:
//   Frontend page : frontend/src/pages/admin/addStaff.tsx      (route /admin/add-staff)
//   Frontend API  : frontend/api/addStaffApi.ts
//   Backend route : backend/src/routes/addStaff.routes.ts (API /api/admin/add-staff)
//   Controller    : backend/src/controllers/admin/addStaff.controller.ts
//   Service       : backend/src/services/addStaff.service.ts
//   Validation    : backend/src/validations/addStaff.validation.ts
// ======================================================================

import { Router } from "express";

import {
  getStaffListController,
  getStaffByIdController,
  getStaffPhotoController,
  createStaffController,
  updateStaffController,
  updateStaffStatusController,
  resetStaffPasswordController,
  deleteStaffController,
  getStaffFormOptionsController,
  addStaffRoleController,
} from "../../controllers/admin/addStaff.controller";

// Mounted at /api/admin/add-staff (admin only)
// Non-teaching staff: accountant, librarian, driver, peon, ...
const router = Router();

router.get("/", getStaffListController);
router.post("/", createStaffController);

// Dropdown data (must stay above "/:id")
router.get("/form-options", getStaffFormOptionsController);
// Add a new staff role to the school's list (saved in staff_lookup_values)
router.post("/roles", addStaffRoleController);

router.get("/:id", getStaffByIdController);
router.patch("/:id", updateStaffController);
router.delete("/:id", deleteStaffController);

router.get("/:id/photo", getStaffPhotoController);
router.patch("/:id/status", updateStaffStatusController);
router.post("/:id/reset-password", resetStaffPasswordController);

export default router;
