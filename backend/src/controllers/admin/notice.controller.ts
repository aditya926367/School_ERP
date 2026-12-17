import type {
  Request,
  Response,
} from "express";

import {
  StudentError,
} from "../../services/student.service";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import type {
  AnnouncementActor,
} from "../../services/announcement.service";

import type {
  NoticePortal,
} from "../../services/notice.service";

import {
  noticeIdSchema,
  createNoticeSchema,
  updateNoticeSchema,
  attachNoticeDocumentSchema,
  noticeQuerySchema,
  noticeFeedQuerySchema,
} from "../../validations/admin/notice.validation";

import * as service
  from "../../services/notice.service";

// ==========================================
// AUTHENTICATED ACTOR
// ==========================================

function getActor(
  req: Request
): AnnouncementActor {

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
// 1. CREATE NOTICE
// ==========================================

export async function createNoticeController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.createNotice(

      getActor(req),

      createNoticeSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Notice draft created",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET NOTICES
// ==========================================

export async function getNoticesController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getNotices(

      getActor(req),

      noticeQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Notices retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET NOTICE DETAILS
// ==========================================

export async function getNoticeByIdController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getNoticeById(

      getActor(req),

      noticeIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Notice retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. UPDATE NOTICE
// ==========================================

export async function updateNoticeController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.updateNotice(

      getActor(req),

      noticeIdSchema.parse(req.params.id),

      updateNoticeSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Notice updated",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. PUBLISH NOTICE
// ==========================================

export async function publishNoticeController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.publishNotice(

      getActor(req),

      noticeIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Notice published successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. ARCHIVE NOTICE
// ==========================================

export async function archiveNoticeController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.archiveNotice(

      getActor(req),

      noticeIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Notice archived",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. ATTACH DOCUMENT
// ==========================================

export async function attachNoticeDocumentController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.attachNoticeDocument(

        getActor(req),

        noticeIdSchema.parse(req.params.id),

        attachNoticeDocumentSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      201,
      "Notice document attached",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. REMOVE DOCUMENT
// ==========================================

export async function removeNoticeDocumentController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.removeNoticeDocument(

        getActor(req),

        noticeIdSchema.parse(req.params.id),

        noticeIdSchema.parse(
          req.params.documentId
        )
      );

    return sendSuccess(
      res,
      200,
      "Notice document removed",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 9. PERSONAL NOTICE FEED
// ==========================================

export function getMyNoticesController(
  portal: NoticePortal
) {

  return async (
    req: Request,
    res: Response
  ) => {

    try {

      const data = await service.getMyNotices(

        getActor(req),

        portal,

        noticeFeedQuerySchema.parse(
          req.query
        )
      );

      return sendSuccess(
        res,
        200,
        "Notices retrieved",
        data
      );

    } catch (error) {

      return handleAcademicError(res, error);
    }
  };
}

// ==========================================
// 10. PERSONAL NOTICE DETAILS
// ==========================================

export function getMyNoticeByIdController(
  portal: NoticePortal
) {

  return async (
    req: Request,
    res: Response
  ) => {

    try {

      const data =
        await service.getMyNoticeById(

          getActor(req),

          portal,

          noticeIdSchema.parse(
            req.params.id
          )
        );

      return sendSuccess(
        res,
        200,
        "Notice retrieved",
        data
      );

    } catch (error) {

      return handleAcademicError(res, error);
    }
  };
}