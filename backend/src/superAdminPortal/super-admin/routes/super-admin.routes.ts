import featureRoutes from "./feature.routes";

import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  authenticateSuperAdmin,
} from "../middleware/auth.middleware";

import {
  loginSuperAdminController,
  logoutSuperAdminController,
  getSuperAdminProfileController,
} from "../controllers/auth.controller";

import {
  createOrganizationController,
  getOrganizationsController,
  createSchoolController,
  getSchoolsController,
  getSchoolByIdController,
  updateSchoolController,
  updateSchoolStatusController,
  getSuperAdminDashboardController,
  getPlatformAuditLogsController,
} from "../../../controllers/super-admin/school.controller";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,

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

router.use(authenticateSuperAdmin);
// School feature management APIs.
router.use("/", featureRoutes);


// Authentication

router.post(
  "/logout",
  logoutSuperAdminController
);

router.get(
  "/profile",
  getSuperAdminProfileController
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
