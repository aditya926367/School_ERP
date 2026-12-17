import { Router } from "express";

import {
  getAcademicYearsController,
  getAcademicYearByIdController,
  createAcademicYearController,
  updateAcademicYearController,
  setCurrentAcademicYearController,
  deleteAcademicYearController,
} from "../../controllers/admin/academic-year.controller";

import {
  createAcademicTermController,
  updateAcademicTermController,
  deleteAcademicTermController,
} from "../../controllers/admin/academic-term.controller";

const router = Router();

// Get all academic years
router.get("/", getAcademicYearsController);

// Get academic year by ID
router.get("/:id", getAcademicYearByIdController);

// Create academic year
router.post("/", createAcademicYearController);

// Update academic year
router.patch("/:id", updateAcademicYearController);

// Set current academic year
router.patch("/:id/set-current", setCurrentAcademicYearController);

// Delete academic year
router.delete("/:id", deleteAcademicYearController);

// Terms of an academic year (listed inside GET "/")
router.post("/:id/terms", createAcademicTermController);
router.patch("/:id/terms/:termId", updateAcademicTermController);
router.delete("/:id/terms/:termId", deleteAcademicTermController);

export default router;