import { Router } from "express";

import {
  createCategoryController,
  getCategoriesController,
  getCategoryByIdController,
  updateCategoryController,
  updateCategoryStatusController,
} from "../../controllers/library/category.controller";

import {
  createAuthorController,
  getAuthorsController,
  getAuthorByIdController,
  updateAuthorController,
} from "../../controllers/library/author.controller";

import {
  createPublisherController,
  getPublishersController,
  getPublisherByIdController,
  updatePublisherController,
} from "../../controllers/library/publisher.controller";

const router = Router();

// ==========================================
// CATEGORY ROUTES
// ==========================================

router.get(
  "/categories",
  getCategoriesController
);

router.post(
  "/categories",
  createCategoryController
);

router.get(
  "/categories/:id",
  getCategoryByIdController
);

router.patch(
  "/categories/:id",
  updateCategoryController
);

router.patch(
  "/categories/:id/status",
  updateCategoryStatusController
);

// ==========================================
// AUTHOR ROUTES
// ==========================================

router.get(
  "/authors",
  getAuthorsController
);

router.post(
  "/authors",
  createAuthorController
);

router.get(
  "/authors/:id",
  getAuthorByIdController
);

router.patch(
  "/authors/:id",
  updateAuthorController
);

// ==========================================
// PUBLISHER ROUTES
// ==========================================

router.get(
  "/publishers",
  getPublishersController
);

router.post(
  "/publishers",
  createPublisherController
);

router.get(
  "/publishers/:id",
  getPublisherByIdController
);

router.patch(
  "/publishers/:id",
  updatePublisherController
);

export default router;