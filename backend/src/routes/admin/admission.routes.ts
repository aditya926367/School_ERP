import { Router } from "express";

import {
  getAdmissionsController,
  getAdmissionByIdController,
  createAdmissionController,
  updateAdmissionController,
  updateAdmissionStatusController,
  convertAdmissionController,
  addAdmissionDocumentController,
} from "../../controllers/admission.controller";

const router = Router();

router.get("/", getAdmissionsController);

router.post("/", createAdmissionController);

router.get("/:id", getAdmissionByIdController);

router.patch("/:id", updateAdmissionController);

router.patch(
  "/:id/status",
  updateAdmissionStatusController
);

router.post(
  "/:id/convert",
  convertAdmissionController
);

router.post(
  "/:id/documents",
  addAdmissionDocumentController
);

export default router;