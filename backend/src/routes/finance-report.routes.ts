import { Router } from "express";

import {
  getFinanceSummaryController,
  getDailyCollectionReportController,
  getPaymentModeReportController,
  getClassWiseFinanceReportController,
  getFinancialSummaryController,
} from "../controllers/finance/finance-report.controller";

import {
  getReconciliationIssuesController,
} from "../controllers/accountant/reconciliation.controller";

import {
  requireFeature,
} from "../superAdminPortal/super-admin/middleware/feature-access.middleware";

const router = Router();

// ==========================================
// FINANCE REPORTS
// ==========================================
// FINANCE_REPORTS is checked where this router is mounted.
// Fee-based reports also need FEES. The financial summary
// filters fees, expenses and payroll individually in the service.

router.get(
  "/summary",
  requireFeature("FEES"),
  getFinanceSummaryController
);

router.get(
  "/daily-collection",
  requireFeature("FEES"),
  getDailyCollectionReportController
);

router.get(
  "/payment-modes",
  requireFeature("FEES"),
  getPaymentModeReportController
);

router.get(
  "/class-wise",
  requireFeature("FEES"),
  getClassWiseFinanceReportController
);

router.get(
  "/financial-summary",
  getFinancialSummaryController
);

// ==========================================
// RECONCILIATION
// ==========================================

router.get(
  "/reconciliation",
  requireFeature("FEES"),
  getReconciliationIssuesController
);

export default router;