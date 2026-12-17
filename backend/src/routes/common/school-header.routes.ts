import { Router } from "express";

import {
  getSchoolHeaderController,
  getSchoolLogoController,
} from "../../controllers/admin/admin-school-profile.controller";
import { getCampusScopeController } from "../../controllers/common/campus-scope.controller";

// Mounted at /api/school/header (any logged-in school user, every role).
// Read only: the admin edits these on the School Profile page.
const router = Router();

router.get("/", getSchoolHeaderController);
router.get("/logo", getSchoolLogoController);

// Campuses this user may select in the header (decided by the server)
router.get("/campuses", getCampusScopeController);

export default router;
