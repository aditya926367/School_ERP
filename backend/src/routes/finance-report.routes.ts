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

const router = Router();

// ==========================================
// FINANCE REPORTS
// ==========================================

router.get(
  "/summary",
  getFinanceSummaryController
);

router.get(
  "/daily-collection",
  getDailyCollectionReportController
);

router.get(
  "/payment-modes",
  getPaymentModeReportController
);

router.get(
  "/class-wise",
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
  getReconciliationIssuesController
);

export default router;