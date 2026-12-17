import { Router } from "express";

import {
  createSalaryPaymentController,
  getPendingSalariesController,
  getSalaryPaymentSummaryController,
  getSalaryPaymentsController,
  getSalaryPaymentByIdController,
} from "../../controllers/accountant/salary-payment.controller";

const router = Router();

// Payment history

router.get(
  "/",
  getSalaryPaymentsController
);

// Pending salaries

router.get(
  "/pending",
  getPendingSalariesController
);

// Payment summary

router.get(
  "/summary",
  getSalaryPaymentSummaryController
);

// Record salary payment

router.post(
  "/",
  createSalaryPaymentController
);

// Payment details

router.get(
  "/:id",
  getSalaryPaymentByIdController
);

export default router;