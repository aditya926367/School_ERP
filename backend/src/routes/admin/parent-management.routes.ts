import { Router } from "express";

import {
  getParentsController,
  getParentByIdController,
  createParentController,
  updateParentController,
  getParentChildrenController,
  addGuardianDocumentController,
  removeGuardianDocumentController,
} from "../../controllers/parent/parent.controller";
import {
  createParentAccountController,
  createParentLoginController,
  resetParentPasswordController,
  setParentLoginStatusController,
  linkParentChildrenController,
  unlinkParentChildController,
} from "../../controllers/parent/parent-account.controller";

const router = Router();

// Parent dashboard logins (username P001..., generated password shown once)
router.post("/accounts", createParentAccountController);
router.post("/:id/login", createParentLoginController);
router.post("/:id/reset-password", resetParentPasswordController);
router.patch("/:id/login-status", setParentLoginStatusController);
router.post("/:id/children", linkParentChildrenController);
router.delete("/:id/children/:studentId", unlinkParentChildController);

router.get("/", getParentsController);

router.post("/", createParentController);

router.get("/:id", getParentByIdController);

router.patch("/:id", updateParentController);

router.get(
  "/:id/children",
  getParentChildrenController
);

router.post(
  "/:id/documents",
  addGuardianDocumentController
);

router.delete(
  "/:id/documents/:documentId",
  removeGuardianDocumentController
);

export default router;