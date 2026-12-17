import { Router } from "express";

import {
  generateInvoiceController,
  bulkGenerateInvoicesController,
  getInvoicesController,
  getInvoiceByIdController,
  getMyInvoicesController,
  getMyInvoiceByIdController,
  getChildInvoicesController,
  getChildInvoiceByIdController,
} from "../../controllers/accountant/student-fee-bill.controller";

import {
  getFeeChallanController,
  getChildFeeChallanController,
} from "../../controllers/accountant/fee-challan.controller";

// ==========================================
// ADMIN / ACCOUNTANT
// ==========================================

const router = Router();

router.get(
  "/",
  getInvoicesController
);

router.post(
  "/generate",
  generateInvoiceController
);

router.post(
  "/generate/bulk",
  bulkGenerateInvoicesController
);

router.get(
  "/:id/challan",
  getFeeChallanController
);

router.get(
  "/:id",
  getInvoiceByIdController
);

// ==========================================
// STUDENT ROUTES
// ==========================================

export const studentFeeBillRoutes = Router();

studentFeeBillRoutes.get(
  "/",
  getMyInvoicesController
);

studentFeeBillRoutes.get(
  "/:id/challan",
  getFeeChallanController
);

studentFeeBillRoutes.get(
  "/:id",
  getMyInvoiceByIdController
);

// ==========================================
// PARENT ROUTES
// ==========================================

export const parentFeeBillRoutes = Router();

parentFeeBillRoutes.get(
  "/children/:studentId",
  getChildInvoicesController
);

parentFeeBillRoutes.get(
  "/children/:studentId/:id/challan",
  getChildFeeChallanController
);

parentFeeBillRoutes.get(
  "/children/:studentId/:id",
  getChildInvoiceByIdController
);

export default router;