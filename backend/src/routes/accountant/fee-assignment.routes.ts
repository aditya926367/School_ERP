import { Router } from "express";

import {
  createFeeAssignmentController,
  bulkFeeAssignmentController,
  getFeeAssignmentsController,
  getFeeAssignmentByIdController,
  createDiscountController,
  decideDiscountController,
  cancelDiscountController,
} from "../../controllers/accountant/fee-assignment.controller";

const router = Router();

// ==========================================
// STUDENT FEE ASSIGNMENTS
// ==========================================

router.get(
  "/fee-assignments",
  getFeeAssignmentsController
);

router.post(
  "/fee-assignments",
  createFeeAssignmentController
);

router.post(
  "/fee-assignments/bulk",
  bulkFeeAssignmentController
);

router.get(
  "/fee-assignments/:id",
  getFeeAssignmentByIdController
);

// ==========================================
// DISCOUNT REQUESTS
// ==========================================

router.post(
  "/fee-assignments/:id/discounts",
  createDiscountController
);

router.patch(
  "/fee-discounts/:discountId/cancel",
  cancelDiscountController
);

// ==========================================
// ADMIN-ONLY DISCOUNT APPROVAL
// ==========================================

export const discountApprovalRoutes = Router();

discountApprovalRoutes.patch(
  "/fee-discounts/:discountId/decision",
  decideDiscountController
);

export default router;