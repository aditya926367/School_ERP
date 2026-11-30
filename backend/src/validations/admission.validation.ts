import { z } from "zod";

import {
  birthDateSchema,
  createStudentSchema,
} from "./student.validation";

export const admissionIdSchema = z.uuid();

export const admissionStatusSchema = z.enum([
  "submitted",
  "under_review",
  "approved",
  "rejected",
  "converted",
  "withdrawn",
]);

const admissionFields = z.object({
  application_no: z.string().trim().min(1).max(60),

  academic_year_id: z.uuid().nullable().optional(),

  applicant_name: z.string().trim().min(1).max(200),

  date_of_birth: birthDateSchema.nullable().optional(),

  applying_for_class: z.string().trim().max(80)
    .nullable().optional(),

  parent_name: z.string().trim().max(180)
    .nullable().optional(),

  parent_phone: z.string().trim().max(30)
    .nullable().optional(),

  parent_email: z.email().max(254)
    .nullable().optional(),

  application_date: z.iso.date().optional(),

  remarks: z.string().trim().max(2000)
    .nullable().optional(),
}).strict();

export const createAdmissionSchema = admissionFields;

export const updateAdmissionSchema = admissionFields
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const updateAdmissionStatusSchema = z.object({
  status: z.enum([
    "submitted",
    "under_review",
    "approved",
    "rejected",
    "withdrawn",
  ]),

  remarks: z.string().trim().max(2000)
    .nullable().optional(),
}).strict();

export const convertAdmissionSchema =
  createStudentSchema.omit({
    status: true,
  }).extend({
    enrollment: createStudentSchema.shape.enrollment
      .unwrap(),
  });

export const admissionQuerySchema = z.object({
  search: z.string().trim().min(1).max(200).optional(),

  status: admissionStatusSchema.optional(),

  academic_year_id: z.uuid().optional(),

  page: z.coerce.number().int().min(1)
    .max(1000000).default(1),

  limit: z.coerce.number().int().min(1)
    .max(100).default(20),
}).strict();

export const admissionDocumentSchema = z.object({
  file_asset_id: z.uuid(),

  doc_type: z.string().trim().min(1).max(80)
    .nullable().optional(),
}).strict();

export type CreateAdmissionInput =
  z.infer<typeof createAdmissionSchema>;

export type UpdateAdmissionInput =
  z.infer<typeof updateAdmissionSchema>;

export type AdmissionQueryInput =
  z.infer<typeof admissionQuerySchema>;

export type ConvertAdmissionInput =
  z.infer<typeof convertAdmissionSchema>;

export type UpdateAdmissionStatusInput =
  z.infer<typeof updateAdmissionStatusSchema>;

export type AdmissionDocumentInput =
  z.infer<typeof admissionDocumentSchema>;