import { requireFeature } from "../../superAdminPortal/super-admin/middleware/feature-access.middleware";
import { personalExamRoutes } from "../common/exam.routes";
import marksRoutes from "../common/marks.routes";
import homeworkRoutes from "../common/homework.routes";
import { teacherTimetableRoutes } from "../common/timetable.routes";
import attendanceRoutes from "../common/attendance.routes";
import { Router } from "express";
import teacherDashboardRoutes from "./teacher-dashboard.routes";
import {
  personalPayslipRoutes,
} from "../accountant/payslip.routes";

import announcementRoutes, {
  teacherAnnouncementFeedRoutes,
} from "../common/announcement.routes";

import {
  teacherNoticeRoutes,
} from "../admin/notice.routes";

import messageRoutes from "../common/message.routes";
import notificationRoutes from "../common/notification.routes";

import {
  getMyClassesController,
  getMyProfileController,
  getMyStudentsController,
  getAttendanceHistoryController,
  getMyResultsController,
} from "../../controllers/teacher/teacher-portal.controller";

const router = Router();

// teacher routes will be added here later

router.use("/attendance", requireFeature("ATTENDANCE"), attendanceRoutes);

router.use("/timetable", requireFeature("TIMETABLE"), teacherTimetableRoutes);

router.use("/homework", requireFeature("HOMEWORK"), homeworkRoutes);

router.use("/marks", requireFeature("EXAMINATION"), marksRoutes);

router.use("/exams", requireFeature("EXAMINATION"), personalExamRoutes);

router.use("/my-payslips", requireFeature("PAYROLL"), personalPayslipRoutes);

router.use("/announcements", requireFeature("ANNOUNCEMENT"), announcementRoutes);

router.use("/announcement-feed", requireFeature("ANNOUNCEMENT"), teacherAnnouncementFeedRoutes);

router.use("/notices", requireFeature("NOTICE"), teacherNoticeRoutes);

router.use("/messages", requireFeature("MESSAGING"), messageRoutes);
router.use("/notifications", requireFeature("NOTIFICATION"), notificationRoutes);

// My Classes (attendance and timetable parts are feature-filtered in the service)
router.get("/my-classes", getMyClassesController);
// Own staff profile (read only)
router.get("/profile", getMyProfileController);
router.get("/my-students", getMyStudentsController);
router.get(
  "/attendance-history",
  requireFeature("ATTENDANCE"),
  getAttendanceHistoryController
);
router.get(
  "/my-results",
  requireFeature("EXAMINATION"),
  getMyResultsController
);

// Teacher dashboard (each section is feature-filtered in the service)
router.use("/dashboard", teacherDashboardRoutes);

export default router;