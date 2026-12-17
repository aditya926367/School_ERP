
import { Router } from "express";

import {
  getAdminDashboardController,
} from "../../controllers/admin/dashboard.controller";

const router = Router();

router.get("/", getAdminDashboardController);

export default router;
