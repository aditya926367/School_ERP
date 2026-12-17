import { Router } from "express";

import {
  getFeeHeadsController,
  getFeeHeadByIdController,
  createFeeHeadController,
  updateFeeHeadController,
  updateFeeHeadStatusController,

  getFeeStructuresController,
  getFeeStructureByIdController,
  createFeeStructureController,
  addFeeStructureItemsController,
  updateFeeStructureController,
  updateFeeStructureStatusController,
} from "../../controllers/accountant/fee-structure.controller";

const router = Router();

// ==========================================
// FEE HEADS
// ==========================================

router.get(
  "/fee-heads",
  getFeeHeadsController
);

router.post(
  "/fee-heads",
  createFeeHeadController
);

router.get(
  "/fee-heads/:id",
  getFeeHeadByIdController
);

router.patch(
  "/fee-heads/:id",
  updateFeeHeadController
);

router.patch(
  "/fee-heads/:id/status",
  updateFeeHeadStatusController
);

// ==========================================
// FEE STRUCTURES
// ==========================================

router.get(
  "/fee-structures",
  getFeeStructuresController
);

router.post(
  "/fee-structures",
  createFeeStructureController
);

router.get(
  "/fee-structures/:id",
  getFeeStructureByIdController
);

router.patch(
  "/fee-structures/:id",
  updateFeeStructureController
);

router.post(
  "/fee-structures/:id/items",
  addFeeStructureItemsController
);

router.patch(
  "/fee-structures/:id/status",
  updateFeeStructureStatusController
);

export default router;