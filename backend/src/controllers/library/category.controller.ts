import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  StudentError,
} from "../../services/student.service";

import {
  catalogIdSchema,
  createCategorySchema,
  updateCategorySchema,
  updateCategoryStatusSchema,
  categoryQuerySchema,
} from "../../validations/library/library-catalog.validation";

import * as service
  from "../../services/library-catalog.service";

// ==========================================
// GET LIBRARY ACTOR
// ==========================================

export function getLibraryActor(
  req: Request
): service.LibraryActor {

  if (!req.user) {

    throw new StudentError(
      401,
      "Authentication required"
    );
  }

  return {

    schoolId: req.user.schoolId,

    userId: req.user.userId,

    roles: req.user.roles,
  };
}

// ==========================================
// CREATE CATEGORY
// ==========================================

export async function createCategoryController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.createCategory(

      getLibraryActor(req),

      createCategorySchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Category created successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// GET CATEGORIES
// ==========================================

export async function getCategoriesController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getCategories(

      getLibraryActor(req),

      categoryQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Categories retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// GET CATEGORY DETAILS
// ==========================================

export async function getCategoryByIdController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getCategoryById(

      getLibraryActor(req),

      catalogIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Category retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// UPDATE CATEGORY
// ==========================================

export async function updateCategoryController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.updateCategory(

      getLibraryActor(req),

      catalogIdSchema.parse(req.params.id),

      updateCategorySchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Category updated successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// UPDATE CATEGORY STATUS
// ==========================================

export async function updateCategoryStatusController(
  req: Request,
  res: Response
) {

  try {

    const body =
      updateCategoryStatusSchema.parse(
        req.body
      );

    const data =
      await service.updateCategoryStatus(

        getLibraryActor(req),

        catalogIdSchema.parse(req.params.id),

        body.status
      );

    return sendSuccess(
      res,
      200,
      "Category status updated",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}