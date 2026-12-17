
import { Router } from "express";

import {
  getAcademicOverviewController,
  getClassPerformanceController,
  getSubjectPerformanceController,
  getStudentPerformanceController,
  getRankReportController,
} from "../../controllers/admin/academic-report.controller";

const router = Router();

router.get("/overview", getAcademicOverviewController);
router.get("/class-wise", getClassPerformanceController);
router.get("/subject-wise", getSubjectPerformanceController);
router.get("/student-performance", getStudentPerformanceController);
router.get("/ranks", getRankReportController);

export default router;
