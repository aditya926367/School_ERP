import { Router } from "express";

import {
  getParentsController,
  getParentByIdController,
  createParentController,
  updateParentController,
  getParentChildrenController,
  addGuardianDocumentController,
  removeGuardianDocumentController,
} from "../controllers/parent/parent.controller";

const router = Router();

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