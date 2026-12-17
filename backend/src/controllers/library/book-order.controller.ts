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
  bookOrderIdSchema,
  createBookOrderSchema,
  receiveBookOrderSchema,
  cancelBookOrderSchema,
  bookOrderQuerySchema,
} from "../../validations/library/book-order.validation";

import * as service
  from "../../services/book-order.service";

// ==========================================
// 1. CREATE ORDER
// ==========================================

export async function createBookOrderController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.createBookOrder(

      getLibraryActor(req),

      createBookOrderSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Book order created successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET ALL ORDERS
// ==========================================

export async function getBookOrdersController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getBookOrders(

      getLibraryActor(req),

      bookOrderQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Book orders retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET ORDER DETAILS
// ==========================================

export async function getBookOrderByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getBookOrderById(

        getLibraryActor(req),

        bookOrderIdSchema.parse(req.params.id)
      );

    return sendSuccess(
      res,
      200,
      "Book order retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. RECEIVE BOOK ORDER
// ==========================================

export async function receiveBookOrderController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.receiveBookOrder(

        getLibraryActor(req),

        bookOrderIdSchema.parse(req.params.id),

        receiveBookOrderSchema.parse(req.body)
      );

    return sendSuccess(

      res,

      data.replayed ? 200 : 201,

      data.replayed

        ? "Delivery already recorded"

        : "Books received and inventory updated",

      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. CANCEL ORDER
// ==========================================

export async function cancelBookOrderController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.cancelBookOrder(

        getLibraryActor(req),

        bookOrderIdSchema.parse(req.params.id),

        cancelBookOrderSchema.parse(req.body)
      );

    return sendSuccess(
      res,
      200,
      "Book order cancelled",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. GET ORDER RECEIPTS
// ==========================================

export async function getBookOrderReceiptsController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getBookOrderReceipts(

        getLibraryActor(req),

        bookOrderIdSchema.parse(req.params.id)
      );

    return sendSuccess(
      res,
      200,
      "Order delivery history retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. GET RECEIPT DETAILS
// ==========================================

export async function getBookOrderReceiptByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getBookOrderReceiptById(

        getLibraryActor(req),

        bookOrderIdSchema.parse(
          req.params.receiptId
        )
      );

    return sendSuccess(
      res,
      200,
      "Order receipt retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}