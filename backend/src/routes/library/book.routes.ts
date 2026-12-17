import { Router } from "express";

import {
  createBookController,
  getBooksController,
  getBookByIdController,
  updateBookController,
  updateBookStatusController,
  createBookCopyController,
  createBookCopiesBulkController,
  getBookCopiesController,
  getBookCopyByIdController,
  updateBookCopyController,
  updateBookCopyStatusController,
  importBooksController,
} from "../../controllers/library/book.controller";

const router = Router();

// ==========================================
// BOOK MASTER ROUTES
// ==========================================

router.get("/", getBooksController);

router.post("/", createBookController);
router.post("/import", importBooksController);

router.get("/:id", getBookByIdController);

router.patch("/:id", updateBookController);

router.patch(
  "/:id/status",
  updateBookStatusController
);

// ==========================================
// PHYSICAL BOOK COPY ROUTES
// ==========================================

router.get(
  "/:id/copies",
  getBookCopiesController
);

router.post(
  "/:id/copies",
  createBookCopyController
);

router.post(
  "/:id/copies/bulk",
  createBookCopiesBulkController
);

router.get(
  "/:id/copies/:copyId",
  getBookCopyByIdController
);

router.patch(
  "/:id/copies/:copyId",
  updateBookCopyController
);

router.patch(
  "/:id/copies/:copyId/status",
  updateBookCopyStatusController
);

export default router;