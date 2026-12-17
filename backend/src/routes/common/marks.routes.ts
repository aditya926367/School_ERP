import { Router } from "express";

import {
  getMarksController,
  saveMarksController,
} from "../../controllers/common/marks.controller";

const router = Router();

router.get(
  "/exam-subjects/:examSubjectId",
  getMarksController
);

router.post(
  "/exam-subjects/:examSubjectId/bulk",
  saveMarksController
);

export default router;