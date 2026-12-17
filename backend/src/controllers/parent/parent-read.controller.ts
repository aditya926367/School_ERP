// Parent portal read controllers (Parent V1.1).
// Same request validation (same schemas, in the same order), same success
// messages and the same error handling as the shared controllers they
// replace for /api/parent; only the service call is the single-statement
// version in services/parent-read.service.ts.
import type { Request, Response } from "express";
import { getSchoolId } from "../../utils/tenant";
import { handleAcademicError, sendSuccess } from "../../utils/academic-response";
import { StudentError } from "../../services/student.service";
import * as fast from "../../services/parent-read.service";
import { isJsonQueryReady } from "../../lib/prisma-json-query";
import * as attendanceService from "../../services/attendance.service";
import * as homeworkService from "../../services/homework.service";
import * as timetableService from "../../services/timetable.service";
import * as examService from "../../services/exam.service";
import * as feeBillService from "../../services/student-fee-bill.service";
import * as receiptService from "../../services/receipt.service";
import * as resultService from "../../services/result.service";
import { attendanceHistorySchema, attendanceIdSchema } from "../../validations/common/attendance.validation";
import { homeworkIdSchema, personalHomeworkQuerySchema } from "../../validations/common/homework.validation";
import { personalTimetableQuerySchema, timetableIdSchema } from "../../validations/common/timetable.validation";
import { examIdSchema, personalExamQuerySchema } from "../../validations/common/exam.validation";
import { invoiceIdSchema, personalInvoiceQuerySchema } from "../../validations/accountant/student-fee-bill.validation";
import { personalPaymentHistorySchema, receiptIdSchema } from "../../validations/accountant/receipt.validation";
import { personalResultQuerySchema, resultIdSchema } from "../../validations/common/result.validation";

// The single-statement versions, or the original services when the relation
// metadata they need could not be read at startup (same results either way)
const read = isJsonQueryReady()
  ? fast
  : {
      getChildAttendance: attendanceService.getChildAttendance,
      getChildHomework: homeworkService.getChildHomework,
      getChildTimetable: timetableService.getChildTimetable,
      getChildExamSchedule: (actor: fast.ParentReadActor, yearId: string | undefined, childId: string) =>
        examService.getPersonalExamSchedule(actor, yearId, childId),
      getChildInvoices: feeBillService.getPersonalInvoices,
      getChildInvoiceById: feeBillService.getPersonalInvoiceById,
      getChildFeeChallan: feeBillService.getFeeChallan,
      getChildPaymentHistory: receiptService.getPersonalPaymentHistory,
      getChildReceipt: receiptService.getPersonalReceipt,
      getChildResults: resultService.getPersonalResults,
      getChildReportCard: resultService.getPersonalReportCard,
    };

function getActor(req: Request): fast.ParentReadActor {
  if (!req.user?.userId) throw new StudentError(401, "Authentication required");
  return { schoolId: getSchoolId(req), userId: req.user.userId, roles: req.user.roles };
}

function getUserId(req: Request): string {
  if (!req.user?.userId) throw new StudentError(401, "Authentication required");
  return req.user.userId;
}

export async function getChildAttendanceController(req: Request, res: Response) {
  try {
    const data = await read.getChildAttendance(
      getActor(req),
      attendanceIdSchema.parse(req.params.studentId),
      attendanceHistorySchema.parse(req.query)
    );
    return sendSuccess(res, 200, "Child attendance retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildHomeworkController(req: Request, res: Response) {
  try {
    const data = await read.getChildHomework(
      getActor(req),
      homeworkIdSchema.parse(req.params.studentId),
      personalHomeworkQuerySchema.parse(req.query)
    );
    return sendSuccess(res, 200, "Child homework retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildTimetableController(req: Request, res: Response) {
  try {
    const data = await read.getChildTimetable(
      getSchoolId(req),
      getUserId(req),
      timetableIdSchema.parse(req.params.studentId),
      personalTimetableQuerySchema.parse(req.query)
    );
    return sendSuccess(res, 200, "Child timetable retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildExamScheduleController(req: Request, res: Response) {
  try {
    const input = personalExamQuerySchema.parse(req.query);
    const data = await read.getChildExamSchedule(
      getActor(req),
      input.academic_year_id,
      examIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child exam schedule retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildInvoicesController(req: Request, res: Response) {
  try {
    const data = await read.getChildInvoices(
      getActor(req),
      personalInvoiceQuerySchema.parse(req.query),
      invoiceIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child invoices retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildInvoiceByIdController(req: Request, res: Response) {
  try {
    const data = await read.getChildInvoiceById(
      getActor(req),
      invoiceIdSchema.parse(req.params.id),
      invoiceIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child invoice retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildFeeChallanController(req: Request, res: Response) {
  try {
    const data = await read.getChildFeeChallan(
      getActor(req),
      invoiceIdSchema.parse(req.params.id),
      invoiceIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child fee challan retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildPaymentHistoryController(req: Request, res: Response) {
  try {
    const data = await read.getChildPaymentHistory(
      getActor(req),
      personalPaymentHistorySchema.parse(req.query),
      receiptIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child payment history retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildReceiptController(req: Request, res: Response) {
  try {
    const data = await read.getChildReceipt(
      getActor(req),
      receiptIdSchema.parse(req.params.id),
      receiptIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child fee receipt retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildResultsController(req: Request, res: Response) {
  try {
    const input = personalResultQuerySchema.parse(req.query);
    const data = await read.getChildResults(
      getActor(req),
      input.academic_year_id,
      resultIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child results retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildReportCardController(req: Request, res: Response) {
  try {
    const data = await read.getChildReportCard(
      getActor(req),
      resultIdSchema.parse(req.params.examId),
      resultIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child report card retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
