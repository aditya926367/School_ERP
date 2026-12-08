
import { Router } from "express";

import {
  getTeacherDashboardController,
} from "../controllers/teacher/dashboard.controller";
const router = Router();

router.get("/", getTeacherDashboardController);
export default router;
