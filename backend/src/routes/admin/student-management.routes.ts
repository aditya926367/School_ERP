import { Router } from "express";

import {
  getStudentsController,
  getStudentByIdController,
  createStudentController,
  updateStudentController,
  getEnrollmentsController,
  createEnrollmentController,
  updateEnrollmentController,
  linkGuardianController,
  unlinkGuardianController,
  addStudentDocumentController,
  linkStudentAccountController
} from "../../controllers/admin/student.controller";

const router = Router();

// Student management
router.get("/", getStudentsController);

router.post("/", createStudentController);

router.get("/:id", getStudentByIdController);

router.patch("/:id", updateStudentController);

// Enrollment
router.get("/:id/enrollments", getEnrollmentsController);

router.post("/:id/enrollments", createEnrollmentController);

router.patch(
  "/:id/enrollments/:enrollmentId",
  updateEnrollmentController
);

// Guardians
router.post(
  "/:id/guardians",
  linkGuardianController
);

router.delete(
  "/:id/guardians/:guardianId",
  unlinkGuardianController
);

// Documents
router.post(
  "/:id/documents",
  addStudentDocumentController
);
router.patch(
  "/:id/account",
  linkStudentAccountController
);

export default router;