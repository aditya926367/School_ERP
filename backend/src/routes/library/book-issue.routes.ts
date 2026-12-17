import { Router } from "express";

import {
  issueBookController,
  returnBookController,
  renewBookController,
  getBookIssuesController,
  getBookIssueByIdController,
  getCopyByBarcodeController,
  getCirculationPolicyController,
} from "../../controllers/library/book-issue.controller";

const router = Router();

// ==========================================
// LIST AND CREATE ISSUES
// ==========================================

router.get(
  "/",
  getBookIssuesController
);

router.post(
  "/",
  issueBookController
);

// ==========================================
// STATIC ROUTES
// ==========================================

router.get(
  "/policy",
  getCirculationPolicyController
);

router.get(
  "/barcode/:barcode",
  getCopyByBarcodeController
);

// ==========================================
// INDIVIDUAL ISSUE
// ==========================================

router.get(
  "/:id",
  getBookIssueByIdController
);

// ==========================================
// RETURN AND RENEWAL
// ==========================================

router.patch(
  "/:id/return",
  returnBookController
);

router.patch(
  "/:id/renew",
  renewBookController
);

export default router;