import { Router } from "express";

import {
  createLibraryMemberController,
  getLibraryMembersController,
  getLibraryMemberByIdController,
  updateLibraryMemberController,
  updateLibraryMemberStatusController,
  getLibraryMemberByCodeController,
  findMemberCandidateController,
  searchMemberCandidatesController,
} from "../../controllers/library/member.controller";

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

// Find a student / staff member to register
// (?member_type=student|staff&code=ADMISSION_NO|STAFF_CODE)

router.get(
  "/lookup",
  findMemberCandidateController
);

// Search students / teachers to register, by name or code
// (?member_type=student|staff&search=...&page=&limit=). Teachers only,
// minimal fields, librarian's campus only.

router.get(
  "/candidates",
  searchMemberCandidatesController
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
