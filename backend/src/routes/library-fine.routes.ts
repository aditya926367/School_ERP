import { Router } from "express";

import {
  getLibraryFinesController,
  getLibraryFineByIdController,
  collectLibraryFineController,
  waiveLibraryFineController,
  getLibraryFinePaymentsController,
  getLibraryFineReceiptController,
  getLibraryFineSummaryController,
} from "../controllers/library/fine.controller";

const router = Router();

// ==========================================
// FINE LIST AND SUMMARY
// ==========================================

router.get(
  "/",
  getLibraryFinesController
);

router.get(
  "/summary",
  getLibraryFineSummaryController
);

// ==========================================
// PAYMENT HISTORY AND RECEIPTS
// ==========================================

router.get(
  "/payments",
  getLibraryFinePaymentsController
);

router.get(
  "/payments/:paymentId/receipt",
  getLibraryFineReceiptController
);

// ==========================================
// INDIVIDUAL FINE DETAILS
// ==========================================

router.get(
  "/:id",
  getLibraryFineByIdController
);

// ==========================================
// COLLECT PAYMENT
// ==========================================

router.post(
  "/:id/payments",
  collectLibraryFineController
);

// ==========================================
// WAIVE FINE - ADMIN ONLY IN SERVICE
// ==========================================

router.patch(
  "/:id/waive",
  waiveLibraryFineController
);

export default router;