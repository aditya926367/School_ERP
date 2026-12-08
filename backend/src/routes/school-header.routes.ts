import { Router } from "express";

import {
  getSchoolHeaderController,
  getSchoolLogoController,
} from "../controllers/admin/admin-school-profile.controller";

// Mounted at /api/school/header (any logged-in school user, every role).
// Read only: the admin edits these on the School Profile page.
const router = Router();

router.get("/", getSchoolHeaderController);
router.get("/logo", getSchoolLogoController);

export default router;
