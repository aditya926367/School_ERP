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

import {
  announcementIdSchema,
  createAnnouncementSchema,
  updateAnnouncementSchema,
  announcementQuerySchema,
  announcementFeedQuerySchema,
} from "../../validations/common/announcement.validation";

import type {

  AnnouncementActor,

  AnnouncementPortal,

} from "../../services/announcement.service";

import * as service
  from "../../services/announcement.service";

// ==========================================
// GET AUTHENTICATED ACTOR
// ==========================================

function getAnnouncementActor(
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
// 1. CREATE ANNOUNCEMENT
// ==========================================

export async function createAnnouncementController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.createAnnouncement(

        getAnnouncementActor(req),

        createAnnouncementSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      201,
      "Announcement draft created",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET ANNOUNCEMENTS
// ==========================================

export async function getAnnouncementsController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getAnnouncements(

        getAnnouncementActor(req),

        announcementQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Announcements retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET ANNOUNCEMENT DETAILS
// ==========================================

export async function getAnnouncementByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getAnnouncementById(

        getAnnouncementActor(req),

        announcementIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Announcement retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. UPDATE ANNOUNCEMENT
// ==========================================

export async function updateAnnouncementController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.updateAnnouncement(

        getAnnouncementActor(req),

        announcementIdSchema.parse(
          req.params.id
        ),

        updateAnnouncementSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      200,
      "Announcement updated",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. PUBLISH ANNOUNCEMENT
// ==========================================

export async function publishAnnouncementController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.publishAnnouncement(

        getAnnouncementActor(req),

        announcementIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Announcement published successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. ARCHIVE ANNOUNCEMENT
// ==========================================

export async function archiveAnnouncementController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.archiveAnnouncement(

        getAnnouncementActor(req),

        announcementIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Announcement archived",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. PERSONAL ANNOUNCEMENT FEED
// ==========================================

export function getMyAnnouncementsController(
  portal: AnnouncementPortal
) {

  return async (
    req: Request,
    res: Response
  ) => {

    try {

      const data =
        await service.getMyAnnouncements(

          getAnnouncementActor(req),

          portal,

          announcementFeedQuerySchema.parse(
            req.query
          )
        );

      return sendSuccess(
        res,
        200,
        "Personal announcements retrieved",
        data
      );

    } catch (error) {

      return handleAcademicError(res, error);
    }
  };
}

// ==========================================
// 8. PERSONAL ANNOUNCEMENT DETAILS
// ==========================================

export function getMyAnnouncementByIdController(
  portal: AnnouncementPortal
) {

  return async (
    req: Request,
    res: Response
  ) => {

    try {

      const data =
        await service.getMyAnnouncementById(

          getAnnouncementActor(req),

          portal,

          announcementIdSchema.parse(
            req.params.id
          )
        );

      return sendSuccess(
        res,
        200,
        "Announcement retrieved",
        data
      );

    } catch (error) {

      return handleAcademicError(res, error);
    }
  };
}