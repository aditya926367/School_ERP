import { Router } from "express";

import {
  getPaymentHistoryController,
  getCollectionSummaryController,
  getReceiptController,
  getMyPaymentHistoryController,
  getMyReceiptController,
  getChildPaymentHistoryController,
  getChildReceiptController,
} from "../../controllers/accountant/receipt.controller";

// ==========================================
// ADMIN / ACCOUNTANT
// ==========================================

const router = Router();

router.get(
  "/",
  getPaymentHistoryController
);

router.get(
  "/summary",
  getCollectionSummaryController
);

router.get(
  "/:id/receipt",
  getReceiptController
);

// ==========================================
// STUDENT
// ==========================================

export const studentReceiptRoutes =
  Router();

studentReceiptRoutes.get(
  "/",
  getMyPaymentHistoryController
);

studentReceiptRoutes.get(
  "/:id/receipt",
  getMyReceiptController
);

// ==========================================
// PARENT
// ==========================================

export const parentReceiptRoutes =
  Router();

parentReceiptRoutes.get(
  "/children/:studentId",
  getChildPaymentHistoryController
);

parentReceiptRoutes.get(
  "/children/:studentId/:id/receipt",
  getChildReceiptController
);

export default router;