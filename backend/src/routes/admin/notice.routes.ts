import { Router } from "express";

import {
  createNoticeController,
  getNoticesController,
  getNoticeByIdController,
  updateNoticeController,
  publishNoticeController,
  archiveNoticeController,
  attachNoticeDocumentController,
  removeNoticeDocumentController,
  getMyNoticesController,
  getMyNoticeByIdController,
} from "../../controllers/admin/notice.controller";

import type {
  NoticePortal,
} from "../../services/notice.service";

// ==========================================
// ADMIN MANAGEMENT ROUTES
// ==========================================

const router = Router();

router.get(
  "/",
  getNoticesController
);

router.post(
  "/",
  createNoticeController
);

router.get(
  "/:id",
  getNoticeByIdController
);

router.patch(
  "/:id",
  updateNoticeController
);

router.patch(
  "/:id/publish",
  publishNoticeController
);

router.patch(
  "/:id/archive",
  archiveNoticeController
);

router.post(
  "/:id/documents",
  attachNoticeDocumentController
);

router.delete(
  "/:id/documents/:documentId",
  removeNoticeDocumentController
);

// ==========================================
// PERSONAL NOTICE ROUTER FACTORY
// ==========================================

function createNoticeFeedRouter(
  portal: NoticePortal
) {

  const feedRouter = Router();

  feedRouter.get(
    "/",
    getMyNoticesController(portal)
  );

  feedRouter.get(
    "/:id",
    getMyNoticeByIdController(portal)
  );

  return feedRouter;
}

// ==========================================
// ROLE-SPECIFIC ROUTES
// ==========================================

export const adminNoticeFeedRoutes =
  createNoticeFeedRouter("admin");

export const teacherNoticeRoutes =
  createNoticeFeedRouter("teacher");

export const studentNoticeRoutes =
  createNoticeFeedRouter("student");

export const parentNoticeRoutes =
  createNoticeFeedRouter("parent");

export const accountantNoticeRoutes =
  createNoticeFeedRouter("accountant");

export const libraryNoticeRoutes =
  createNoticeFeedRouter("librarian");

export default router;