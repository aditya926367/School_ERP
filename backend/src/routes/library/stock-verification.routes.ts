import { Router } from "express";

import {
  createStockVerificationController,
  verifyStockItemController,
  getStockVerificationsController,
  getStockVerificationByIdController,
  getStockVerificationItemsController,
  submitStockVerificationController,
  approveStockVerificationController,
  rejectStockVerificationController,
  cancelStockVerificationController,
} from "../../controllers/library/stock-verification.controller";

const router = Router();

// ==========================================
// CREATE AND LIST VERIFICATIONS
// ==========================================

router.get(
  "/",
  getStockVerificationsController
);

router.post(
  "/",
  createStockVerificationController
);

// ==========================================
// VERIFICATION DETAILS
// ==========================================

router.get(
  "/:id",
  getStockVerificationByIdController
);

router.get(
  "/:id/items",
  getStockVerificationItemsController
);

// ==========================================
// VERIFY COPY
// ==========================================

router.patch(
  "/:id/items",
  verifyStockItemController
);

// ==========================================
// SUBMIT FOR APPROVAL
// ==========================================

router.patch(
  "/:id/submit",
  submitStockVerificationController
);

// ==========================================
// ADMIN ACTIONS
// ==========================================

router.patch(
  "/:id/approve",
  approveStockVerificationController
);

router.patch(
  "/:id/reject",
  rejectStockVerificationController
);

router.patch(
  "/:id/cancel",
  cancelStockVerificationController
);

export default router;