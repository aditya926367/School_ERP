import { Router } from "express";

import {
  getSchoolProfileController,
  updateSchoolProfileController,
  uploadBrandingController,
  removeBrandingController,
  getBrandingFileController,
} from "../../controllers/admin/admin-school-profile.controller";

// Mounted at /api/admin/school-profile (admin only)
const router = Router();

router.get("/", getSchoolProfileController);
router.patch("/", updateSchoolProfileController);

router.get("/branding/:kind/file", getBrandingFileController);
router.put("/branding/:kind", uploadBrandingController);
router.delete("/branding/:kind", removeBrandingController);

export default router;
