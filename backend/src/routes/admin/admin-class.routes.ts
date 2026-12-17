import { Router } from "express";

import {
  getClassOverviewController,
  createClassController,
  updateClassController,
  deleteClassController,
  createSectionController,
  updateSectionController,
  deleteSectionController,
  addClassSubjectController,
  updateClassSubjectController,
  removeClassSubjectController,
} from "../../controllers/admin/admin-class.controller";

// Mounted at /api/admin/class-management (admin only)
const router = Router();

router.get("/", getClassOverviewController);

router.post("/classes", createClassController);
router.patch("/classes/:id", updateClassController);
router.delete("/classes/:id", deleteClassController);

router.post("/classes/:id/sections", createSectionController);
router.patch("/sections/:id", updateSectionController);
router.delete("/sections/:id", deleteSectionController);

router.post("/classes/:id/subjects", addClassSubjectController);
router.patch("/class-subjects/:id", updateClassSubjectController);
router.delete("/class-subjects/:id", removeClassSubjectController);

export default router;
