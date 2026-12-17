
import { Router } from "express";

import {
  getParentDashboardController,
} from "../../controllers/parent/dashboard.controller";

const router = Router();

router.get("/", getParentDashboardController);

export default router;
