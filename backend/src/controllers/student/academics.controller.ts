import type { Request, Response } from "express";
import { getCommunicationActor } from "../common/notification.controller";
import { sendSuccess, handleAcademicError } from "../../utils/academic-response";
import { getMyAttendance, getMyClasses } from "../../services/student-academics.service";
import { StudentError } from "../../services/student.service";

export async function myAttendance(req: Request, res: Response) {
  try {
    if (Object.keys(req.query).length) throw new StudentError(400, "Unexpected query parameters");
    return sendSuccess(res, 200, "Student attendance retrieved", await getMyAttendance(getCommunicationActor(req)));
  } catch (error) { return handleAcademicError(res, error); }
}
export async function myClasses(req: Request, res: Response) {
  try {
    if (Object.keys(req.query).length) throw new StudentError(400, "Unexpected query parameters");
    return sendSuccess(res, 200, "Student classes retrieved", await getMyClasses(getCommunicationActor(req)));
  } catch (error) { return handleAcademicError(res, error); }
}
