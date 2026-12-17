import { Router } from "express";

import {
  getPayslipsController,
  getPayslipByIdController,
  getMyPayslipsController,
  getMyPayslipByIdController,
} from "../../controllers/accountant/payslip.controller";

// ==========================================
// ADMIN AND ACCOUNTANT
// ==========================================

const router = Router();

router.get(
  "/",
  getPayslipsController
);

router.get(
  "/:id",
  getPayslipByIdController
);

// ==========================================
// EMPLOYEE SELF-SERVICE
// ==========================================

export const personalPayslipRoutes =
  Router();

personalPayslipRoutes.get(
  "/",
  getMyPayslipsController
);

personalPayslipRoutes.get(
  "/:id",
  getMyPayslipByIdController
);

export default router;