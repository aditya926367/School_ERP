
import { Router } from "express";

import {
  createCertificateTemplateController,
  getCertificateTemplatesController,
  getCertificateTemplateByIdController,
  updateCertificateTemplateController,
  updateCertificateTemplateStatusController,
  issueCertificateController,
  getCertificatesController,
  getCertificateByIdController,
  updateCertificateController,
  lockCertificateController,
  revokeCertificateController,
  getMyCertificatesController,
  getMyCertificateByIdController,
} from "../../controllers/admin/certificate.controller";

const router = Router();

// Certificate Templates

router.get("/templates", getCertificateTemplatesController);
router.post("/templates", createCertificateTemplateController);

router.get("/templates/:id", getCertificateTemplateByIdController);
router.patch("/templates/:id", updateCertificateTemplateController);

router.patch(
  "/templates/:id/status",
  updateCertificateTemplateStatusController
);

// Certificate Management

router.get("/", getCertificatesController);
router.post("/issue", issueCertificateController);

router.get("/:id", getCertificateByIdController);
router.patch("/:id", updateCertificateController);

router.patch("/:id/lock", lockCertificateController);
router.patch("/:id/revoke", revokeCertificateController);

// Student Certificates

export const studentCertificateRoutes = Router();

studentCertificateRoutes.get(
  "/",
  getMyCertificatesController("student")
);

studentCertificateRoutes.get(
  "/:id",
  getMyCertificateByIdController("student")
);

// Parent Certificates

export const parentCertificateRoutes = Router();

parentCertificateRoutes.get(
  "/",
  getMyCertificatesController("parent")
);

parentCertificateRoutes.get(
  "/:id",
  getMyCertificateByIdController("parent")
);

export default router;
