import { Router } from "express";

import {

  createAnnouncementController,

  getAnnouncementsController,

  getAnnouncementByIdController,

  updateAnnouncementController,

  publishAnnouncementController,

  archiveAnnouncementController,

  getMyAnnouncementsController,

  getMyAnnouncementByIdController,

} from "../../controllers/common/announcement.controller";

import type {
  AnnouncementPortal,
} from "../../services/announcement.service";

// ==========================================
// MANAGEMENT ROUTER
// ==========================================

const router = Router();

router.get(
  "/",
  getAnnouncementsController
);

router.post(
  "/",
  createAnnouncementController
);

router.get(
  "/:id",
  getAnnouncementByIdController
);

router.patch(
  "/:id",
  updateAnnouncementController
);

router.patch(
  "/:id/publish",
  publishAnnouncementController
);

router.patch(
  "/:id/archive",
  archiveAnnouncementController
);

// ==========================================
// PERSONAL FEED ROUTER FACTORY
// ==========================================

function createFeedRouter(
  portal: AnnouncementPortal
) {

  const feedRouter = Router();

  feedRouter.get(

    "/",

    getMyAnnouncementsController(portal)
  );

  feedRouter.get(

    "/:id",

    getMyAnnouncementByIdController(portal)
  );

  return feedRouter;
}

// ==========================================
// ROLE-SPECIFIC FEED ROUTES
// ==========================================

export const adminAnnouncementFeedRoutes =
  createFeedRouter("admin");

export const teacherAnnouncementFeedRoutes =
  createFeedRouter("teacher");

export const studentAnnouncementRoutes =
  createFeedRouter("student");

export const parentAnnouncementRoutes =
  createFeedRouter("parent");

export const accountantAnnouncementRoutes =
  createFeedRouter("accountant");

export const libraryAnnouncementRoutes =
  createFeedRouter("librarian");

export default router;