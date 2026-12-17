import { Router } from "express";

import {
  getLibraryDashboardController,
} from "../../controllers/library/dashboard.controller";

const router = Router();

// ==========================================
// LIBRARY DASHBOARD
// ==========================================

router.get(
  "/",
  getLibraryDashboardController
);

export default router;