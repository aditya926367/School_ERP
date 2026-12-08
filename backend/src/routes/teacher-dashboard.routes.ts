import { Router } from "express";

import {
  getTeacherDashboardController,
} from "../controllers/teacher/dashboard.controller";

// Mounted at /api/teacher/dashboard (teacher only)
const router = Router();

router.get("/", getTeacherDashboardController);

const router = Router();

router.get("/", getTeacherDashboardController);
export default router;
