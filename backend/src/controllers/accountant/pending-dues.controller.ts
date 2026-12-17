import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getInvoiceActor,
} from "./student-fee-bill.controller";

import {
  duesIdSchema,
  pendingDuesQuerySchema,
  createReminderSchema,
  bulkReminderSchema,
  reminderHistorySchema,
} from "../../validations/accountant/pending-dues.validation";

import * as service
  from "../../services/pending-dues.service";

// ==========================================
// 1. GET PENDING DUES
// ==========================================

export async function getPendingDuesController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getPendingDues(

      getInvoiceActor(req),

      pendingDuesQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Pending dues retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. CLASS-WISE DUES
// ==========================================

export async function getClassWiseDuesController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getClassWiseDues(

      getInvoiceActor(req),

      pendingDuesQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Class-wise dues retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. STUDENT-WISE DUES
// ==========================================

export async function getStudentWiseDuesController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getStudentWiseDues(

      getInvoiceActor(req),

      pendingDuesQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Student-wise dues retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. FEE DEFAULTER LIST
// ==========================================

export async function getDefaultersController(
  req: Request,
  res: Response
) {

  try {

    const filters =
      pendingDuesQuerySchema.parse(req.query);

    const data =
      await service.getStudentWiseDues(

        getInvoiceActor(req),

        {
          ...filters,

          due_status: "overdue",
        }
      );

    return sendSuccess(
      res,
      200,
      "Overdue student list retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. CREATE REMINDER
// ==========================================

export async function createReminderController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.createReminder(

      getInvoiceActor(req),

      createReminderSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      data.status === "sent" ? "Reminder sent" : "Reminder queued",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. CREATE BULK REMINDERS
// ==========================================

export async function createBulkRemindersController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.createBulkReminders(

        getInvoiceActor(req),

        bulkReminderSchema.parse(req.body)
      );

    return sendSuccess(
      res,
      201,
      "Reminders processed",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. REMINDER HISTORY
// ==========================================

export async function getReminderHistoryController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getReminderHistory(

        getInvoiceActor(req),

        reminderHistorySchema.parse(req.query)
      );

    return sendSuccess(
      res,
      200,
      "Reminder history retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. CANCEL REMINDER
// ==========================================

export async function cancelReminderController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.cancelReminder(

      getInvoiceActor(req),

      duesIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Reminder cancelled successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}
