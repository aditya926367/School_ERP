import { Router } from "express";
import {
  authenticateSuperAdmin,
} from "../middleware/auth.middleware";
import {
  getProductFeaturesController,
  getSchoolFeaturesController,
  updateSchoolFeatureController,
  bulkUpdateSchoolFeaturesController,
  resetSchoolFeatureController,
} from "../controllers/feature.controller";
const router = Router();
// All feature management routes require
// verified Super Admin authentication.
router.use(authenticateSuperAdmin);
// ==========================================
// PRODUCT FEATURE CATALOGUE
// ==========================================
router.get(
  "/features",
  getProductFeaturesController
);
// ==========================================
// SCHOOL FEATURE CONFIGURATION
// ==========================================
router.get(
  "/schools/:id/features",
  getSchoolFeaturesController
);
// Register the static bulk route before
// the dynamic feature code route.
router.patch(
  "/schools/:id/features/bulk",
  bulkUpdateSchoolFeaturesController
);
router.patch(
  "/schools/:id/features/:code",
  updateSchoolFeatureController
);
router.delete(
  "/schools/:id/features/:code",
  resetSchoolFeatureController
);
export default router;