
import { Router } from "express";

import {
  getTeacherDashboardController,
} from "../controllers/teacher/dashboard.controller";
import teacherDashboardRoutes from "./teacher-dashboard.routes";
const router = Router();

router.get("/", getTeacherDashboardController);
// Teacher Dashboard
router.use("/dashboard", teacherDashboardRoutes);
export default router;
