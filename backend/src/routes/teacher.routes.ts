import { requireFeature } from "../superAdminPortal/super-admin/middleware/feature-access.middleware";
import { personalExamRoutes } from "./exam.routes";
import marksRoutes from "./marks.routes";
import homeworkRoutes from "./homework.routes";
import { teacherTimetableRoutes } from "./timetable.routes";
import attendanceRoutes from "./attendance.routes";
import { Router } from "express";
import teacherDashboardRoutes from "./teacher-dashboard.routes";
import {
  personalPayslipRoutes,
} from "./payslip.routes";

import announcementRoutes, {
  teacherAnnouncementFeedRoutes,
} from "./announcement.routes";

import {
  teacherNoticeRoutes,
} from "./notice.routes";

import messageRoutes from "./message.routes";
import notificationRoutes from "./notification.routes";

import {
  getMyClassesController,
  getMyProfileController,
  getMyStudentsController,
  getAttendanceHistoryController,
  getMyResultsController,
} from "../controllers/teacher/teacher-portal.controller";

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