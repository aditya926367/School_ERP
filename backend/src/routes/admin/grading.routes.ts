import { Router } from "express";

import {
  getGradingScalesController,
  getGradingByIdController,
  createGradingController,
  updateGradingController,
  updateGradingStatusController,
} from "../../controllers/admin/grading.controller";

const router = Router();

router.get("/", getGradingScalesController);

router.post("/", createGradingController);

router.get("/:id", getGradingByIdController);

router.patch("/:id", updateGradingController);

router.patch(
  "/:id/status",
  updateGradingStatusController
);

export default router;