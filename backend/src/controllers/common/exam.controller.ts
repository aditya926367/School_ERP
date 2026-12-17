import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { StudentError } from "../../services/student.service";

import {
  examIdSchema,
  createExamSchema,
  updateExamSchema,
  examQuerySchema,
  createExamSubjectSchema,
  examTransitionSchema,
  personalExamQuerySchema,
} from "../../validations/common/exam.validation";

import * as service from "../../services/exam.service";

export function getExamActor(
  req: Request
): service.ExamActor {
  if (!req.user?.userId) {
    throw new StudentError(401, "Authentication required");
  }

  return {
    schoolId: getSchoolId(req),
    userId: req.user.userId,
    roles: req.user.roles,
  };
}

export async function getExamsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getExams(
      getSchoolId(req),
      examQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Exams retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getExamByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getExamById(
      getSchoolId(req),
      examIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Exam retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function createExamController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createExam(
      getSchoolId(req),
      createExamSchema.parse(req.body)
    );

    return sendSuccess(res, 201, "Exam created", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateExamController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateExam(
      getSchoolId(req),
      examIdSchema.parse(req.params.id),
      updateExamSchema.parse(req.body)
    );

    return sendSuccess(res, 200, "Exam updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function addExamSubjectController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.addExamSubject(
      getSchoolId(req),
      examIdSchema.parse(req.params.id),
      createExamSubjectSchema.parse(req.body)
    );

    return sendSuccess(res, 201, "Exam subject added", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function removeExamSubjectController(
  req: Request,
  res: Response
) {
  try {
    await service.removeExamSubject(
      getSchoolId(req),
      examIdSchema.parse(req.params.id),
      examIdSchema.parse(req.params.subjectId)
    );

    return sendSuccess(res, 200, "Exam subject removed");
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function deleteExamController(
  req: Request,
  res: Response
) {
  try {
    await service.deleteExam(
      getSchoolId(req),
      examIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Exam deleted");
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateExamStatusController(
  req: Request,
  res: Response
) {
  try {
    const input = examTransitionSchema.parse(req.body);

    const data = await service.updateExamStatus(
      getSchoolId(req),
      examIdSchema.parse(req.params.id),
      input.status
    );

    return sendSuccess(res, 200, "Exam status updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getPersonalExamScheduleController(
  req: Request,
  res: Response
) {
  try {
    const input = personalExamQuerySchema.parse(req.query);

    const data = await service.getPersonalExamSchedule(
      getExamActor(req),
      input.academic_year_id
    );

    return sendSuccess(res, 200, "Exam schedule retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildExamScheduleController(
  req: Request,
  res: Response
) {
  try {
    const input = personalExamQuerySchema.parse(req.query);

    const data = await service.getPersonalExamSchedule(
      getExamActor(req),
      input.academic_year_id,
      examIdSchema.parse(req.params.studentId)
    );

    return sendSuccess(res, 200, "Child exam schedule retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}