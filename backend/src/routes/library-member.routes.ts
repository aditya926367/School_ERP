import { Router } from "express";

import {
  createLibraryMemberController,
  getLibraryMembersController,
  getLibraryMemberByIdController,
  updateLibraryMemberController,
  updateLibraryMemberStatusController,
  getLibraryMemberByCodeController,
} from "../controllers/library/member.controller";

const router = Router();

// Get all members

router.get(
  "/",
  getLibraryMembersController
);

// Create membership

router.post(
  "/",
  createLibraryMemberController
);

// Get member by membership code

router.get(
  "/code/:code",
  getLibraryMemberByCodeController
);

// Get individual member

router.get(
  "/:id",
  getLibraryMemberByIdController
);

// Update membership

router.patch(
  "/:id",
  updateLibraryMemberController
);

// Update membership status

router.patch(
  "/:id/status",
  updateLibraryMemberStatusController
);

export default router;