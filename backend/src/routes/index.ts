
import { Router } from "express";

import healthRoutes from "./health.routes";
import adminRoutes from "./admin.routes";
import studentRoutes from "./student.routes";
import parentRoutes from "./parent.routes";
import teacherRoutes from "./teacher.routes";
import libraryRoutes from "./library.routes";
import accountantRoutes from "./accountant.routes";
import authRoutes from "./auth.routes";
import schoolHeaderRoutes from "./school-header.routes";
import { authenticate } from "../middleware/auth";
import { authorize } from "../middleware/authorize";
import superAdminRoutes from "../superAdminPortal/super-admin/routes/super-admin.routes";
import notificationRoutes from "./notification.routes";
import { requireFeature } from "../superAdminPortal/super-admin/middleware/feature-access.middleware";


const router = Router();


// Public routes
router.use("/health", healthRoutes);
router.use("/auth", authRoutes);

// Protected routes

// School name, address and logo for the main header (every role)
router.use("/school/header", authenticate, schoolHeaderRoutes);

// The header bell: every signed-in school user reads only their own notifications
router.use("/notifications", authenticate, requireFeature("NOTIFICATION"), notificationRoutes);

router.use(
  "/admin",
  authenticate,
  authorize("admin"),
  adminRoutes
);

router.use(
  "/teacher",
  authenticate,
  authorize("teacher"),
  teacherRoutes
);

router.use(
  "/student",
  authenticate,
  authorize("student"),
  studentRoutes
);

router.use(
  "/parent",
  authenticate,
  authorize("parent"),
  parentRoutes
);

router.use(
  "/library",
  authenticate,
  authorize("admin", "librarian"),
  libraryRoutes
);

router.use(
  "/accountant",
  authenticate,
  authorize("admin", "accountant"),
  accountantRoutes
);
router.use("/super-admin", superAdminRoutes);

export default router;

