import { Router } from "express";

import {
  getExamResultsController,
  publishResultsController,
  getMyResultsController,
  getMyReportCardController,
  getChildResultsController,
  getChildReportCardController,
} from "../../controllers/common/result.controller";

// Admin result routes

const router = Router();

router.get(
  "/exams/:examId",
  getExamResultsController
);

router.post(
  "/exams/:examId/publish",
  publishResultsController
);

// Student result routes

export const studentResultRoutes = Router();

studentResultRoutes.get(
  "/",
  getMyResultsController
);

studentResultRoutes.get(
  "/exams/:examId",
  getMyReportCardController
);

// Parent result routes

export const parentResultRoutes = Router();

parentResultRoutes.get(
  "/children/:studentId",
  getChildResultsController
);

parentResultRoutes.get(
  "/children/:studentId/exams/:examId",
  getChildReportCardController
);

export default router;