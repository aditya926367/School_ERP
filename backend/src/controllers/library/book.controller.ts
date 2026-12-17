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
  bookIdSchema,
  createBookRequestSchema,
  importBooksSchema,
  updateBookSchema,
  updateBookStatusSchema,
  createBookCopySchema,
  bulkBookCopiesSchema,
  updateBookCopySchema,
  updateCopyStatusSchema,
  bookQuerySchema,
  bookCopyQuerySchema,
} from "../../validations/library/book.validation";

import * as service
  from "../../services/book.service";

// ==========================================
// 1. CREATE BOOK
// ==========================================

export async function createBookController(
  req: Request,
  res: Response
) {
  try {

    // catalog_only only decides whether zero copies are allowed.
    const { catalog_only: _catalogOnly, ...input } =
      createBookRequestSchema.parse(req.body);

    const data = await service.createBook(
      getLibraryActor(req),
      input
    );

    return sendSuccess(
      res,
      201,
      "Book created successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET BOOKS
// ==========================================

export async function getBooksController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getBooks(
      getLibraryActor(req),
      bookQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Books retrieved successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET BOOK DETAILS
// ==========================================

export async function getBookByIdController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getBookById(
      getLibraryActor(req),
      bookIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Book retrieved successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. UPDATE BOOK
// ==========================================

export async function updateBookController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.updateBook(
      getLibraryActor(req),
      bookIdSchema.parse(req.params.id),
      updateBookSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Book updated successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. UPDATE BOOK STATUS
// ==========================================

export async function updateBookStatusController(
  req: Request,
  res: Response
) {
  try {

    const body =
      updateBookStatusSchema.parse(req.body);

    const data =
      await service.updateBookStatus(
        getLibraryActor(req),
        bookIdSchema.parse(req.params.id),
        body.status
      );

    return sendSuccess(
      res,
      200,
      "Book status updated",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. ADD SINGLE COPY
// ==========================================

export async function createBookCopyController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.createBookCopy(
      getLibraryActor(req),
      bookIdSchema.parse(req.params.id),
      createBookCopySchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Book copy created successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. ADD MULTIPLE COPIES
// ==========================================

export async function createBookCopiesBulkController(
  req: Request,
  res: Response
) {
  try {

    const data =
      await service.createBookCopiesBulk(
        getLibraryActor(req),
        bookIdSchema.parse(req.params.id),
        bulkBookCopiesSchema.parse(req.body)
      );

    return sendSuccess(
      res,
      201,
      "Book copies created successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. GET BOOK COPIES
// ==========================================

export async function getBookCopiesController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getBookCopies(
      getLibraryActor(req),
      bookIdSchema.parse(req.params.id),
      bookCopyQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Book copies retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 9. GET COPY DETAILS
// ==========================================

export async function getBookCopyByIdController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.getBookCopyById(
      getLibraryActor(req),
      bookIdSchema.parse(req.params.id),
      bookIdSchema.parse(req.params.copyId)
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
// 10. UPDATE COPY
// ==========================================

export async function updateBookCopyController(
  req: Request,
  res: Response
) {
  try {

    const data = await service.updateBookCopy(
      getLibraryActor(req),
      bookIdSchema.parse(req.params.id),
      bookIdSchema.parse(req.params.copyId),
      updateBookCopySchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Book copy updated successfully",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 11. UPDATE COPY STATUS
// ==========================================

export async function updateBookCopyStatusController(
  req: Request,
  res: Response
) {
  try {

    const data =
      await service.updateBookCopyStatus(
        getLibraryActor(req),
        bookIdSchema.parse(req.params.id),
        bookIdSchema.parse(req.params.copyId),
        updateCopyStatusSchema.parse(req.body)
      );

    return sendSuccess(
      res,
      200,
      "Book copy status updated",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /library/books/import
export async function importBooksController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.importBooks(
      getLibraryActor(req),
      importBooksSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      data.saved ? 201 : 200,
      data.saved
        ? "Books imported successfully"
        : data.errors.length
          ? "Some rows have errors. Nothing was saved."
          : "All rows are valid",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
