
import { Router } from "express";

import {
  createAwardController,
  getAwardsController,
  getAwardByIdController,
  updateAwardController,
  publishAwardController,
  archiveAwardController,
  getMyAwardsController,
  getMyAwardByIdController,
} from "../../controllers/admin/award.controller";

const router = Router();

// Admin Award Management

router.get("/", getAwardsController);
router.post("/", createAwardController);

router.get("/:id", getAwardByIdController);
router.patch("/:id", updateAwardController);

router.patch("/:id/publish", publishAwardController);
router.patch("/:id/archive", archiveAwardController);

// Student Achievements

export const studentAwardRoutes = Router();

studentAwardRoutes.get(
  "/",
  getMyAwardsController("student")
);

studentAwardRoutes.get(
  "/:id",
  getMyAwardByIdController("student")
);

// Parent Achievements

export const parentAwardRoutes = Router();

parentAwardRoutes.get(
  "/",
  getMyAwardsController("parent")
);

parentAwardRoutes.get(
  "/:id",
  getMyAwardByIdController("parent")
);

export default router;
