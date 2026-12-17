import { Router } from "express";

import {
  getHomeworkController,
  getHomeworkByIdController,
  createHomeworkController,
  updateHomeworkController,
  updateHomeworkStatusController,
  deleteHomeworkController,
  addHomeworkDocumentController,
  getSubmissionsController,
  evaluateSubmissionController,
  getMyHomeworkController,
  submitHomeworkController,
  getChildHomeworkController,
} from "../../controllers/common/homework.controller";

// ==========================================
// ADMIN AND TEACHER ROUTES
// ==========================================

const router = Router();

router.get("/", getHomeworkController);

router.post("/", createHomeworkController);

router.get("/:id", getHomeworkByIdController);

router.patch("/:id", updateHomeworkController);

router.delete("/:id", deleteHomeworkController);

router.patch(
  "/:id/status",
  updateHomeworkStatusController
);

router.post(
  "/:id/documents",
  addHomeworkDocumentController
);

router.get(
  "/:id/submissions",
  getSubmissionsController
);

router.patch(
  "/:id/submissions/:submissionId/evaluate",
  evaluateSubmissionController
);

// ==========================================
// STUDENT ROUTES
// ==========================================

export const studentHomeworkRoutes = Router();

studentHomeworkRoutes.get(
  "/",
  getMyHomeworkController
);

studentHomeworkRoutes.post(
  "/:id/submit",
  submitHomeworkController
);

// ==========================================
// PARENT ROUTES
// ==========================================

export const parentHomeworkRoutes = Router();

parentHomeworkRoutes.get(
  "/children/:studentId",
  getChildHomeworkController
);

export default router;