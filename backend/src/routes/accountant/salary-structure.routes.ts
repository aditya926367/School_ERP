import { Router } from "express";

import {
  createSalaryStructureController,
  getSalaryStructuresController,
  getSalaryStructureByIdController,
  getEffectiveSalaryController,
  getSalaryHistoryController,
} from "../../controllers/accountant/salary-structure.controller";

const router = Router();

// ==========================================
// ADMIN / ACCOUNTANT READ ACCESS
// ==========================================

router.get(
  "/",
  getSalaryStructuresController
);

router.get(
  "/staff/:staffId/current",
  getEffectiveSalaryController
);

router.get(
  "/staff/:staffId/history",
  getSalaryHistoryController
);

router.get(
  "/:id",
  getSalaryStructureByIdController
);

// ==========================================
// ADMIN-ONLY SALARY CONFIGURATION
// ==========================================

export const salaryStructureManagementRoutes =
  Router();

salaryStructureManagementRoutes.post(
  "/",
  createSalaryStructureController
);

export default router;