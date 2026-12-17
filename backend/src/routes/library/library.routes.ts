import { requireFeature } from "../../superAdminPortal/super-admin/middleware/feature-access.middleware";
import { Router } from "express";

import {
  personalPayslipRoutes,
} from "../accountant/payslip.routes";

import libraryCatalogRoutes
  from "./library-catalog.routes";

import bookRoutes
  from "./book.routes";

import libraryMemberRoutes
  from "./library-member.routes";

import bookIssueRoutes
  from "./book-issue.routes";

import libraryFineRoutes
  from "./library-fine.routes";

import bookOrderRoutes
  from "./book-order.routes";

import stockVerificationRoutes
  from "./stock-verification.routes";

import libraryReportRoutes
  from "./library-report.routes";

import libraryDashboardRoutes
  from "./library-dashboard.routes";

  import {
  libraryAnnouncementRoutes,
} from "../common/announcement.routes";

import {
  libraryNoticeRoutes,
} from "../admin/notice.routes";

import messageRoutes from "../common/message.routes";
import notificationRoutes from "../common/notification.routes";
import {
  getLibrarySettingsController,
  updateLibrarySettingsController,
} from "../../controllers/library/library-settings.controller";

const router = Router();

router.use("/my-payslips", requireFeature("PAYROLL"), personalPayslipRoutes);
router.use("/announcements", requireFeature("ANNOUNCEMENT"), libraryAnnouncementRoutes);
router.use("/notices", requireFeature("NOTICE"), libraryNoticeRoutes);
router.use("/messages", requireFeature("MESSAGING"), messageRoutes);
router.use("/notifications", requireFeature("NOTIFICATION"), notificationRoutes);

// Library feature protection
router.use(requireFeature("LIBRARY"));

router.get("/settings", getLibrarySettingsController);
router.patch("/settings", updateLibrarySettingsController);


// ==========================================
// LIBRARY DASHBOARD
// ==========================================

router.use(
  "/dashboard",
  libraryDashboardRoutes
);

// ==========================================
// PERSONAL PAYSLIPS
// ==========================================



// ==========================================
// LIBRARY CATALOG
// ==========================================

router.use(
  "/",
  libraryCatalogRoutes
);

// ==========================================
// BOOK MANAGEMENT
// ==========================================

router.use(
  "/books",
  bookRoutes
);

// ==========================================
// LIBRARY MEMBERS
// ==========================================

router.use(
  "/members",
  libraryMemberRoutes
);

// ==========================================
// BOOK ISSUE AND RETURN
// ==========================================

router.use(
  "/book-issues",
  bookIssueRoutes
);

// ==========================================
// LIBRARY FINES
// ==========================================

router.use(
  "/fines",
  libraryFineRoutes
);

// ==========================================
// BOOK ORDERS
// ==========================================

router.use(
  "/book-orders",
  bookOrderRoutes
);

// ==========================================
// STOCK VERIFICATION
// ==========================================

router.use(
  "/stock-verifications",
  stockVerificationRoutes
);

// ==========================================
// LIBRARY REPORTS
// ==========================================

router.use(
  "/reports",
  libraryReportRoutes
);








export default router;