import type {
  Request,
  Response,
} from "express";

import { z } from "zod";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getLibraryActor,
} from "./category.controller";

import {
  libraryMemberIdSchema,
  createLibraryMemberSchema,
  updateLibraryMemberSchema,
  updateMemberStatusSchema,
  libraryMemberQuerySchema,
  memberCandidateQuerySchema,
  memberCandidateSearchSchema,
} from "../../validations/library/library-member.validation";

import * as service
  from "../../services/library-member.service";

// ==========================================
// 1. CREATE MEMBER
// ==========================================

export async function createLibraryMemberController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.createLibraryMember(

        getLibraryActor(req),

        createLibraryMemberSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      201,
      "Library membership created successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET MEMBERS
// ==========================================

export async function getLibraryMembersController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getLibraryMembers(

        getLibraryActor(req),

        libraryMemberQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Library members retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET MEMBER DETAILS
// ==========================================

export async function getLibraryMemberByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getLibraryMemberById(

        getLibraryActor(req),

        libraryMemberIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Library member retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. UPDATE MEMBER
// ==========================================

export async function updateLibraryMemberController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.updateLibraryMember(

        getLibraryActor(req),

        libraryMemberIdSchema.parse(
          req.params.id
        ),

        updateLibraryMemberSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      200,
      "Library membership updated",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. UPDATE MEMBER STATUS
// ==========================================

export async function updateLibraryMemberStatusController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.updateLibraryMemberStatus(

        getLibraryActor(req),

        libraryMemberIdSchema.parse(
          req.params.id
        ),

        updateMemberStatusSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      200,
      "Membership status updated",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. GET MEMBER BY CODE
// ==========================================

export async function getLibraryMemberByCodeController(
  req: Request,
  res: Response
) {

  try {

    const code = z.string()
      .trim()
      .min(1)
      .max(60)
      .parse(req.params.code);

    const data =
      await service.getLibraryMemberByCode(
        getLibraryActor(req),
        code
      );

    return sendSuccess(
      res,
      200,
      "Library member retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}
// ==========================================
// FIND STUDENT / STAFF FOR NEW MEMBERSHIP
// ==========================================

export async function findMemberCandidateController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.findMemberCandidate(

        getLibraryActor(req),

        memberCandidateQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Person found",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}


// ==========================================
// SEARCH STUDENTS / TEACHERS TO REGISTER
// ==========================================

export async function searchMemberCandidatesController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.searchMemberCandidates(
        getLibraryActor(req),
        memberCandidateSearchSchema.parse(req.query)
      );

    return sendSuccess(
      res,
      200,
      "People fetched",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}
