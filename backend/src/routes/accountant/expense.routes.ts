import { Router } from "express";

import {
  createExpenseController,
  getExpensesController,
  getExpenseByIdController,
  updateExpenseController,
  submitExpenseController,
  approveExpenseController,
  payExpenseController,
  cancelExpenseController,
  getExpenseSummaryController,
} from "../../controllers/accountant/expense.controller";

const router = Router();

// ==========================================
// COMMON FINANCE ROUTES
// ==========================================

router.get(
  "/",
  getExpensesController
);

router.get(
  "/summary",
  getExpenseSummaryController
);

router.post(
  "/",
  createExpenseController
);

router.get(
  "/:id",
  getExpenseByIdController
);

router.patch(
  "/:id",
  updateExpenseController
);

router.patch(
  "/:id/submit",
  submitExpenseController
);

router.patch(
  "/:id/pay",
  payExpenseController
);

// ==========================================
// ADMIN-ONLY ROUTES
// ==========================================

export const expenseApprovalRoutes = Router();

expenseApprovalRoutes.patch(
  "/:id/approve",
  approveExpenseController
);

expenseApprovalRoutes.patch(
  "/:id/cancel",
  cancelExpenseController
);

export default router;