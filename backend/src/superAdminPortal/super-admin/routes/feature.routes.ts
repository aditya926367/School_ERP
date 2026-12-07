
import { Router } from "express";

import {
  getProductFeaturesController,
  getSchoolFeaturesController,
  updateSchoolFeatureController,
  bulkUpdateSchoolFeaturesController,
  resetSchoolFeatureController,
} from "../controllers/feature.controller";

const router = Router();

// Authentication is handled by the parent
// Super Admin router before mounting these routes.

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

// Register static bulk route before dynamic route.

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
