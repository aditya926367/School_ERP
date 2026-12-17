import { Router } from "express";

import {
  generatePayrollController,
  getPayrollRunsController,
  getPayrollByIdController,
  getPayrollItemsController,
  updatePayrollItemController,
  submitPayrollController,
  approvePayrollController,
  cancelPayrollController,
} from "../../controllers/accountant/payroll.controller";

const router = Router();

// ==========================================
// ADMIN AND ACCOUNTANT
// ==========================================

router.get(
  "/",
  getPayrollRunsController
);

router.post(
  "/generate",
  generatePayrollController
);

router.get(
  "/:id",
  getPayrollByIdController
);

router.get(
  "/:id/items",
  getPayrollItemsController
);

router.patch(
  "/:id/items/:itemId",
  updatePayrollItemController
);

router.patch(
  "/:id/submit",
  submitPayrollController
);

// ==========================================
// ADMIN ONLY
// ==========================================

export const payrollApprovalRoutes = Router();

payrollApprovalRoutes.patch(
  "/:id/approve",
  approvePayrollController
);

payrollApprovalRoutes.patch(
  "/:id/cancel",
  cancelPayrollController
);

export default router;