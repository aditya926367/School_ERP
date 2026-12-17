import { Router } from "express";

import {
  createBookOrderController,
  getBookOrdersController,
  getBookOrderByIdController,
  receiveBookOrderController,
  cancelBookOrderController,
  getBookOrderReceiptsController,
  getBookOrderReceiptByIdController,
} from "../../controllers/library/book-order.controller";

const router = Router();

// ==========================================
// BOOK ORDERS
// ==========================================

router.get(
  "/",
  getBookOrdersController
);

router.post(
  "/",
  createBookOrderController
);

// ==========================================
// DELIVERY RECEIPT DETAILS
// ==========================================

router.get(
  "/receipts/:receiptId",
  getBookOrderReceiptByIdController
);

// ==========================================
// INDIVIDUAL ORDER
// ==========================================

router.get(
  "/:id",
  getBookOrderByIdController
);

// ==========================================
// RECEIVE BOOKS
// ==========================================

router.post(
  "/:id/receive",
  receiveBookOrderController
);

// ==========================================
// DELIVERY HISTORY
// ==========================================

router.get(
  "/:id/receipts",
  getBookOrderReceiptsController
);

// ==========================================
// CANCEL ORDER
// ==========================================

router.patch(
  "/:id/cancel",
  cancelBookOrderController
);

export default router;