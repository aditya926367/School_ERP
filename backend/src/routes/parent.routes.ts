import { parentReceiptRoutes } from "./receipt.routes";
import { parentFeeBillRoutes } from "./student-fee-bill.routes";
import { parentResultRoutes } from "./result.routes";
import { parentExamRoutes } from "./exam.routes";
import { parentHomeworkRoutes } from "./homework.routes";
import { parentTimetableRoutes } from "./timetable.routes";
import { parentAttendanceRoutes } from "./attendance.routes";
import { Router } from "express";

import {
  getMyParentProfileController,
  getMyChildrenController,
  getMyChildByIdController,
} from "../controllers/parent/parent.controller";

const router = Router();

router.get(
  "/profile",
  getMyParentProfileController
);

router.get(
  "/children",
  getMyChildrenController
);

router.get(
  "/children/:studentId",
  getMyChildByIdController
);

router.use("/attendance", parentAttendanceRoutes);

router.use("/timetable", parentTimetableRoutes);

router.use("/homework", parentHomeworkRoutes);

router.use("/exams", parentExamRoutes);

router.use("/results", parentResultRoutes);

router.use("/fee-bills", parentFeeBillRoutes);

router.use("/payment-history", parentReceiptRoutes);

export default router;