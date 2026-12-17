import { Router } from "express";

import {
  getExamsController,
  getExamByIdController,
  createExamController,
  updateExamController,
  addExamSubjectController,
  removeExamSubjectController,
  updateExamStatusController,
  deleteExamController,
  getPersonalExamScheduleController,
  getChildExamScheduleController,
} from "../../controllers/common/exam.controller";

const router = Router();

router.get("/", getExamsController);

router.post("/", createExamController);

router.get("/:id", getExamByIdController);

router.patch("/:id", updateExamController);

router.delete("/:id", deleteExamController);

router.post(
  "/:id/subjects",
  addExamSubjectController
);

router.delete(
  "/:id/subjects/:subjectId",
  removeExamSubjectController
);

router.patch(
  "/:id/status",
  updateExamStatusController
);

// Teacher and student schedules

export const personalExamRoutes = Router();

personalExamRoutes.get(
  "/",
  getPersonalExamScheduleController
);

// Parent schedules

export const parentExamRoutes = Router();

parentExamRoutes.get(
  "/children/:studentId",
  getChildExamScheduleController
);

export default router;