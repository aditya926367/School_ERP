
import { Router } from "express";

import {
  getStudentDashboardController,
} from "../../controllers/student/dashboard.controller";

const router = Router();

router.get("/", getStudentDashboardController);

export default router;
