import { Router } from "express";

import {
  collectPaymentController,
  getOutstandingInvoicesController,
  getPaymentByIdController,
} from "../../controllers/accountant/fee-collection.controller";

const router = Router();

// Get student outstanding invoices
router.get(
  "/students/:studentId/outstanding",
  getOutstandingInvoicesController
);

// Collect fee payment
router.post(
  "/collect",
  collectPaymentController
);

// Get payment details
router.get(
  "/:id",
  getPaymentByIdController
);

export default router;