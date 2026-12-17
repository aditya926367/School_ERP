import { Router } from "express";

import {
  getStudentFormOptionsController,
  addClassController,
  addSectionController,
  addAcademicYearController,
  getStudentRecordsController,
  getStudentRecordController,
  createStudentRecordController,
  updateStudentRecordController,
  issueStudentLoginController,
} from "../../controllers/admin/admin-student.controller";

// Mounted at /api/admin/student-records (admin only)
const router = Router();

// Dropdown data + "+ Add" from the student form (must stay above "/:id")
router.get("/form-options", getStudentFormOptionsController);
router.post("/form-options/class", addClassController);
router.post("/form-options/section", addSectionController);
router.post("/form-options/academic-year", addAcademicYearController);

router.get("/", getStudentRecordsController);
router.post("/", createStudentRecordController);

router.get("/:id", getStudentRecordController);
router.patch("/:id", updateStudentRecordController);

// Create the student's login, or reset its password (returned once)
router.post("/:id/login", issueStudentLoginController);

export default router;
