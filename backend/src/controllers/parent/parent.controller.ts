import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { StudentError } from "../../services/student.service";

import {
  parentIdSchema,
  createParentSchema,
  updateParentSchema,
  parentQuerySchema,
  guardianDocumentSchema,
} from "../../validations/parent/parent.validation";

import * as service from "../../services/parent.service";

function getUserId(req: Request): string {
  if (!req.user?.userId) {
    throw new StudentError(
      401,
      "Authentication required"
    );
  }

  return req.user.userId;
}

// ==========================================
// ADMIN: GET ALL PARENTS
// ==========================================

export async function getParentsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getParents(
      getSchoolId(req),
      parentQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Parents retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// ADMIN: GET PARENT BY ID
// ==========================================

export async function getParentByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getParentById(
      getSchoolId(req),
      parentIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Parent retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// ADMIN: CREATE PARENT
// ==========================================

export async function createParentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createParent(
      getSchoolId(req),
      createParentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Parent created successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// ADMIN: UPDATE PARENT
// ==========================================

export async function updateParentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateParent(
      getSchoolId(req),
      parentIdSchema.parse(req.params.id),
      updateParentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Parent updated successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// ADMIN: GET LINKED CHILDREN
// ==========================================

export async function getParentChildrenController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getParentChildren(
      getSchoolId(req),
      parentIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Children retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// ADMIN: ADD GUARDIAN DOCUMENT
// ==========================================

export async function addGuardianDocumentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.addGuardianDocument(
      getSchoolId(req),
      parentIdSchema.parse(req.params.id),
      guardianDocumentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Document linked successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// ADMIN: REMOVE GUARDIAN DOCUMENT
// ==========================================

export async function removeGuardianDocumentController(
  req: Request,
  res: Response
) {
  try {
    await service.removeGuardianDocument(
      getSchoolId(req),
      parentIdSchema.parse(req.params.id),
      parentIdSchema.parse(req.params.documentId)
    );

    return sendSuccess(
      res, 200, "Document link removed successfully"
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// PARENT: MY PROFILE
// ==========================================

export async function getMyParentProfileController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMyParentProfile(
      getSchoolId(req),
      getUserId(req)
    );

    return sendSuccess(
      res, 200, "Profile retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// PARENT: SCHOOL CALENDAR (school today + current year)
// ==========================================

export async function getMyParentCalendarController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMyParentCalendar(
      getSchoolId(req),
      getUserId(req)
    );

    return sendSuccess(
      res, 200, "Calendar retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// PARENT: MY CHILDREN
// ==========================================

export async function getMyChildrenController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMyChildren(
      getSchoolId(req),
      getUserId(req)
    );

    return sendSuccess(
      res, 200, "Children retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// PARENT: MY CHILD DETAILS
// ==========================================

export async function getMyChildByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMyChildById(
      getSchoolId(req),
      getUserId(req),
      parentIdSchema.parse(req.params.studentId)
    );

    return sendSuccess(
      res, 200, "Child retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}