import { personalExamRoutes } from "./exam.routes";
import marksRoutes from "./marks.routes";
import homeworkRoutes from "./homework.routes";
import { teacherTimetableRoutes } from "./timetable.routes";
import attendanceRoutes from "./attendance.routes";
import { Router } from "express";
import {
  personalPayslipRoutes,
} from "./payslip.routes";

const router = Router();

// teacher routes will be added here later

router.use("/attendance", attendanceRoutes);

router.use("/timetable", teacherTimetableRoutes);

router.use("/homework", homeworkRoutes);

router.use("/marks", marksRoutes);

router.use("/exams", personalExamRoutes);

router.use(
  "/my-payslips",
  personalPayslipRoutes
);

export default router;