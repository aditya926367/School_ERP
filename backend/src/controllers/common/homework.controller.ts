import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { StudentError } from "../../services/student.service";

import {
  homeworkIdSchema,
  createHomeworkSchema,
  updateHomeworkSchema,
  updateHomeworkStatusSchema,
  homeworkQuerySchema,
  personalHomeworkQuerySchema,
  submitHomeworkSchema,
  evaluateHomeworkSchema,
  homeworkDocumentSchema,
} from "../../validations/common/homework.validation";

import * as service from "../../services/homework.service";

function getActor(
  req: Request
): service.HomeworkActor {
  if (!req.user?.userId) {
    throw new StudentError(
      401,
      "Authentication required"
    );
  }

  return {
    schoolId: getSchoolId(req),
    userId: req.user.userId,
    roles: req.user.roles,
  };
}

// 1. Get homework

export async function getHomeworkController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getHomework(
      getActor(req),
      homeworkQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Homework retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 2. Get homework details

export async function getHomeworkByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getHomeworkById(
      getActor(req),
      homeworkIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Homework retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 3. Create homework

export async function createHomeworkController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createHomework(
      getActor(req),
      createHomeworkSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Homework created", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 4. Update homework

export async function updateHomeworkController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateHomework(
      getActor(req),
      homeworkIdSchema.parse(req.params.id),
      updateHomeworkSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Homework updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 5. Update status

export async function updateHomeworkStatusController(
  req: Request,
  res: Response
) {
  try {
    const input =
      updateHomeworkStatusSchema.parse(req.body);

    const data = await service.updateHomeworkStatus(
      getActor(req),
      homeworkIdSchema.parse(req.params.id),
      input.status
    );

    return sendSuccess(
      res, 200, "Homework status updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 6. Delete draft

export async function deleteHomeworkController(
  req: Request,
  res: Response
) {
  try {
    await service.deleteHomework(
      getActor(req),
      homeworkIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Homework deleted successfully"
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 7. Add document

export async function addHomeworkDocumentController(
  req: Request,
  res: Response
) {
  try {
    const input =
      homeworkDocumentSchema.parse(req.body);

    const data = await service.addHomeworkDocument(
      getActor(req),
      homeworkIdSchema.parse(req.params.id),
      input.file_asset_id
    );

    return sendSuccess(
      res, 201, "Document linked", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 8. Get submissions

export async function getSubmissionsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSubmissions(
      getActor(req),
      homeworkIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Submissions retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 9. Evaluate submission

export async function evaluateSubmissionController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.evaluateSubmission(
      getActor(req),
      homeworkIdSchema.parse(req.params.id),
      homeworkIdSchema.parse(
        req.params.submissionId
      ),
      evaluateHomeworkSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Homework evaluated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 10. Student homework

export async function getMyHomeworkController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMyHomework(
      getActor(req),

      personalHomeworkQuerySchema.parse(
        req.query
      )
    );

    return sendSuccess(
      res, 200, "Homework retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 11. Submit homework

export async function submitHomeworkController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.submitHomework(
      getActor(req),
      homeworkIdSchema.parse(req.params.id),
      submitHomeworkSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Homework submitted", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 12. Parent child homework

export async function getChildHomeworkController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getChildHomework(
      getActor(req),

      homeworkIdSchema.parse(
        req.params.studentId
      ),

      personalHomeworkQuerySchema.parse(
        req.query
      )
    );

    return sendSuccess(
      res, 200, "Child homework retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}