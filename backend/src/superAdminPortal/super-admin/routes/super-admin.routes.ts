import schoolAdminRoutes from "./school-admin.routes";
import {
  createOrganizationController,
  getOrganizationsController,
  getOrganizationByIdController,
  updateOrganizationController,
  updateOrganizationStatusController,
} from "../controllers/organization.controller";
import masterDataRoutes from "./master-data.routes";
import featureRoutes from "./feature.routes";

import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  authenticateSuperAdmin,
} from "../middleware/auth.middleware";

import {
  loginSuperAdminController,
  logoutSuperAdminController,
  logoutAllSuperAdminController,
  getSuperAdminProfileController,
} from "../controllers/auth.controller";

import {
  createSchoolController,
  getSchoolsController,
  getSchoolByIdController,
  updateSchoolController,
  updateSchoolStatusController,
} from "../controllers/school.controller";

import {
  getSuperAdminDashboardController,
} from "../controllers/dashboard.controller";

import {
  getPlatformAuditLogsController,
} from "../controllers/audit.controller";

import {
  getNextSchoolCodeController,
} from "../controllers/school.controller";
const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,

  message: {
    success: false,
    message: "Too many login attempts. Try again later.",
  },
});

// Public login route

router.post(
  "/login",
  loginLimiter,
  loginSuperAdminController
);

// All following routes require platform authentication

// Logout works even after session expiry.
router.post(
  "/logout",
  logoutSuperAdminController
);
// Protected platform routes.
router.use(authenticateSuperAdmin);
router.use("/school-admins", schoolAdminRoutes);
router.use("/master-data", masterDataRoutes);
// School feature management APIs.
router.use("/", featureRoutes);


// Authentication



router.get(
  "/profile",
  getSuperAdminProfileController
);

router.post(
  "/logout-all",
  logoutAllSuperAdminController
);
// Dashboard

router.get(
  "/dashboard",
  getSuperAdminDashboardController
);

// Organizations

router.get(
  "/organizations",
  getOrganizationsController
);

router.post(
  "/organizations",
  createOrganizationController
);

router.get(
  "/organizations/:id",
  getOrganizationByIdController
);
router.patch(
  "/organizations/:id",
  updateOrganizationController
);
router.patch(
  "/organizations/:id/status",
  updateOrganizationStatusController
);
// Schools

router.get(
  "/schools",
  getSchoolsController
);

router.post(
  "/schools",
  createSchoolController
);

router.get(
  "/schools/next-code",
  getNextSchoolCodeController
);
router.get(
  "/schools/:id",
  getSchoolByIdController
);

router.patch(
  "/schools/:id",
  updateSchoolController
);

router.patch(
  "/schools/:id/status",
  updateSchoolStatusController
);

// Platform audit logs

router.get(
  "/audit-logs",
  getPlatformAuditLogsController
);

export default router;
