import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getLibraryActor,
} from "./category.controller";

import {
  issueIdSchema,
  createBookIssueSchema,
  returnBookSchema,
  renewBookSchema,
  bookIssueQuerySchema,
  barcodeSchema,
} from "../../validations/library/book-issue.validation";

import * as service
  from "../../services/book-issue.service";

// ==========================================
// 1. ISSUE BOOK
// ==========================================

export async function issueBookController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.issueBook(

      getLibraryActor(req),

      createBookIssueSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Book issued successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. RETURN BOOK
// ==========================================

export async function returnBookController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.returnBook(

      getLibraryActor(req),

      issueIdSchema.parse(req.params.id),

      returnBookSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Book returned successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. RENEW BOOK
// ==========================================

export async function renewBookController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.renewBook(

      getLibraryActor(req),

      issueIdSchema.parse(req.params.id),

      renewBookSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Book renewed successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. GET ALL ISSUES
// ==========================================

export async function getBookIssuesController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getBookIssues(

      getLibraryActor(req),

      bookIssueQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Book issues retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. GET ISSUE DETAILS
// ==========================================

export async function getBookIssueByIdController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getBookIssueById(

      getLibraryActor(req),

      issueIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Book issue retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. BARCODE LOOKUP
// ==========================================

export async function getCopyByBarcodeController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getCopyByBarcode(

      getLibraryActor(req),

      barcodeSchema.parse(req.params.barcode)
    );

    return sendSuccess(
      res,
      200,
      "Book copy retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. GET LIBRARY POLICY
// ==========================================

export async function getCirculationPolicyController(
  req: Request,
  res: Response
) {
  try {

    const data =
      await service.getCirculationPolicy(
        getLibraryActor(req)
      );

    return sendSuccess(
      res,
      200,
      "Library circulation policy retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}