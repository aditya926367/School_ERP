import { Router } from "express";

import {
  personalPayslipRoutes,
} from "./payslip.routes";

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

const router = Router();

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

router.use(
  "/my-payslips",
  personalPayslipRoutes
);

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