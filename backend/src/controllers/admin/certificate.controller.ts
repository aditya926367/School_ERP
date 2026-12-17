
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  certificateIdSchema,
  createCertificateTemplateSchema,
  updateCertificateTemplateSchema,
  certificateTemplateStatusSchema,
  certificateTemplateQuerySchema,
  issueCertificateSchema,
  updateCertificateSchema,
  revokeCertificateSchema,
  certificateQuerySchema,
  personalCertificateQuerySchema,
} from "../../validations/admin/certificate.validation";

import * as service from "../../services/certificate.service";

export async function createCertificateTemplateController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createCertificateTemplate(
      getCommunicationActor(req),
      createCertificateTemplateSchema.parse(req.body)
    );

    return sendSuccess(res, 201, "Certificate template created", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getCertificateTemplatesController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getCertificateTemplates(
      getCommunicationActor(req),
      certificateTemplateQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Certificate templates retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getCertificateTemplateByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getCertificateTemplateById(
      getCommunicationActor(req),
      certificateIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Certificate template retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateCertificateTemplateController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateCertificateTemplate(
      getCommunicationActor(req),
      certificateIdSchema.parse(req.params.id),
      updateCertificateTemplateSchema.parse(req.body)
    );

    return sendSuccess(res, 200, "Certificate template updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateCertificateTemplateStatusController(
  req: Request,
  res: Response
) {
  try {
    const input = certificateTemplateStatusSchema.parse(req.body);

    const data = await service.updateCertificateTemplateStatus(
      getCommunicationActor(req),
      certificateIdSchema.parse(req.params.id),
      input.is_active
    );

    return sendSuccess(res, 200, "Template status updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function issueCertificateController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.issueCertificate(
      getCommunicationActor(req),
      issueCertificateSchema.parse(req.body)
    );

    return sendSuccess(res, 201, "Certificate draft created", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getCertificatesController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getCertificates(
      getCommunicationActor(req),
      certificateQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Certificates retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getCertificateByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getCertificateById(
      getCommunicationActor(req),
      certificateIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Certificate retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateCertificateController(
  req: Request,
  res: Response
) {
  try {
    const input = updateCertificateSchema.parse(req.body);

    const data = await service.updateCertificate(
      getCommunicationActor(req),
      certificateIdSchema.parse(req.params.id),
      input.remarks
    );

    return sendSuccess(res, 200, "Certificate updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function lockCertificateController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.lockCertificate(
      getCommunicationActor(req),
      certificateIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Certificate issued successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function revokeCertificateController(
  req: Request,
  res: Response
) {
  try {
    const input = revokeCertificateSchema.parse(req.body);

    const data = await service.revokeCertificate(
      getCommunicationActor(req),
      certificateIdSchema.parse(req.params.id),
      input.reason
    );

    return sendSuccess(res, 200, "Certificate revoked", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export function getMyCertificatesController(
  portal: "student" | "parent"
) {
  return async (req: Request, res: Response) => {
    try {
      const data = await service.getMyCertificates(
        getCommunicationActor(req),
        portal,
        personalCertificateQuerySchema.parse(req.query)
      );

      return sendSuccess(res, 200, "Certificates retrieved", data);
    } catch (error) {
      return handleAcademicError(res, error);
    }
  };
}

export function getMyCertificateByIdController(
  portal: "student" | "parent"
) {
  return async (req: Request, res: Response) => {
    try {
      const data = await service.getMyCertificateById(
        getCommunicationActor(req),
        portal,
        certificateIdSchema.parse(req.params.id)
      );

      return sendSuccess(res, 200, "Certificate retrieved", data);
    } catch (error) {
      return handleAcademicError(res, error);
    }
  };
}
