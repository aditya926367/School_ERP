import { Router } from "express";

import {
  getInventoryReportController,
  getCategoryReportController,
  getCirculationReportController,
  getOverdueReportController,
  getMemberReportController,
  getFineCollectionReportController,
  getProcurementReportController,
  getStockVerificationReportController,
  getLostDamagedReportController,
} from "../../controllers/library/library-report.controller";

const router = Router();

// Inventory report

router.get(
  "/inventory",
  getInventoryReportController
);

// Category-wise report

router.get(
  "/category-wise",
  getCategoryReportController
);

// Circulation report

router.get(
  "/circulation",
  getCirculationReportController
);

// Overdue books report

router.get(
  "/overdue",
  getOverdueReportController
);

// Member report

router.get(
  "/members",
  getMemberReportController
);

// Fine collection report

router.get(
  "/fine-collection",
  getFineCollectionReportController
);

// Procurement report

router.get(
  "/procurement",
  getProcurementReportController
);

// Stock verification report

router.get(
  "/stock-verification",
  getStockVerificationReportController
);

// Lost and damaged books report

router.get(
  "/lost-damaged",
  getLostDamagedReportController
);

export default router;