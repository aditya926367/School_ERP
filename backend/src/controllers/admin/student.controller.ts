import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  idSchema,
  createStudentSchema,
  updateStudentSchema,
  enrollmentSchema,
  updateEnrollmentSchema,
  studentQuerySchema,
  guardianLinkSchema,
  studentDocumentSchema,
} from "../../validations/admin/student.validation";

import {
  linkStudentAccountSchema,
} from "../../validations/common/homework.validation";

import * as service from "../../services/student.service";

// 1. Get all students
export async function getStudentsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getStudents(
      getSchoolId(req),
      studentQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Students retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 2. Get student by ID
export async function getStudentByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getStudentById(
      getSchoolId(req),
      idSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Student retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 3. Create student
export async function createStudentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createStudent(
      getSchoolId(req),
      createStudentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Student created successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 4. Update student
export async function updateStudentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateStudent(
      getSchoolId(req),
      idSchema.parse(req.params.id),
      updateStudentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Student updated successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 5. Get student enrollments
export async function getEnrollmentsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getEnrollments(
      getSchoolId(req),
      idSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Enrollments retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 6. Create enrollment
export async function createEnrollmentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createEnrollment(
      getSchoolId(req),
      idSchema.parse(req.params.id),
      enrollmentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Student enrolled successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 7. Update enrollment
export async function updateEnrollmentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateEnrollment(
      getSchoolId(req),
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.enrollmentId),
      updateEnrollmentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Enrollment updated successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 8. Link guardian
export async function linkGuardianController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.linkGuardian(
      getSchoolId(req),
      idSchema.parse(req.params.id),
      guardianLinkSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Guardian linked successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 9. Unlink guardian
export async function unlinkGuardianController(
  req: Request,
  res: Response
) {
  try {
    await service.unlinkGuardian(
      getSchoolId(req),
      idSchema.parse(req.params.id),
      idSchema.parse(req.params.guardianId)
    );

    return sendSuccess(
      res, 200, "Guardian unlinked successfully"
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 10. Add student document
export async function addStudentDocumentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.addStudentDocument(
      getSchoolId(req),
      idSchema.parse(req.params.id),
      studentDocumentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Document linked successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function linkStudentAccountController(
  req: Request,
  res: Response
) {
  try {
    const input =
      linkStudentAccountSchema.parse(req.body);

    const data = await service.linkStudentAccount(
      getSchoolId(req),
      idSchema.parse(req.params.id),
      input.user_id
    );

    return sendSuccess(
      res,
      200,
      "Student account linkage updated",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}