import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
  toDate,
  validateAcademicYear,
  validateFile,
  createStudentRecord,
} from "./student.service";

import type {
  CreateAdmissionInput,
  UpdateAdmissionInput,
  AdmissionQueryInput,
  ConvertAdmissionInput,
  UpdateAdmissionStatusInput,
  AdmissionDocumentInput,
} from "../validations/admin/admission.validation";

// Find admission within school
async function requireAdmission(
  tx: Prisma.TransactionClient,
  schoolId: string,
  admissionId: string
) {
  const admission = await tx.admissions.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: admissionId,
      },
    },
  });

  if (!admission) {
    throw new StudentError(
      404,
      "Admission application not found"
    );
  }

  return admission;
}

const admissionInclude = {
  academic_years: {
    select: {
      id: true,
      name: true,
    },
  },

  students: {
    select: {
      id: true,
      admission_no: true,
      first_name: true,
      last_name: true,
    },
  },
} satisfies Prisma.admissionsInclude;

// 1. Get admissions
export async function getAdmissions(
  schoolId: string,
  filters: AdmissionQueryInput
) {
  const where: Prisma.admissionsWhereInput = {
    school_id: schoolId,
  };

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.academic_year_id) {
    where.academic_year_id = filters.academic_year_id;
  }

  if (filters.search) {
    where.OR = [
      {
        applicant_name: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
      {
        application_no: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
      {
        parent_name: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
    ];
  }

  const [admissions, total] = await prisma.$transaction(
    [
      prisma.admissions.findMany({
        where,
        include: admissionInclude,
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
        orderBy: [
          { application_date: "desc" },
          { id: "asc" },
        ],
      }),

      prisma.admissions.count({ where }),
    ],
    {
      isolationLevel: "RepeatableRead",
    }
  );

  return {
    admissions,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

// 2. Get admission details
export async function getAdmissionById(
  schoolId: string,
  admissionId: string
) {
  const admission = await prisma.admissions.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: admissionId,
      },
    },

    include: {
      ...admissionInclude,
      admission_documents: true,
    },
  });

  if (!admission) {
    throw new StudentError(
      404,
      "Admission application not found"
    );
  }

  return admission;
}

// 3. Create admission
export async function createAdmission(
  schoolId: string,
  data: CreateAdmissionInput
) {
  return prisma.$transaction(
    async (tx) => {
      await validateAcademicYear(
        tx,
        schoolId,
        data.academic_year_id
      );

      return tx.admissions.create({
        data: {
          school_id: schoolId,
          application_no: data.application_no,
          academic_year_id: data.academic_year_id,
          applicant_name: data.applicant_name,

          date_of_birth: data.date_of_birth
            ? toDate(data.date_of_birth)
            : null,

          applying_for_class: data.applying_for_class,
          parent_name: data.parent_name,
          parent_phone: data.parent_phone,
          parent_email: data.parent_email,

          application_date: data.application_date
            ? toDate(data.application_date)
            : undefined,

          remarks: data.remarks,
          status: "submitted",
        },

        include: admissionInclude,
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// 4. Update admission
export async function updateAdmission(
  schoolId: string,
  admissionId: string,
  data: UpdateAdmissionInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireAdmission(
        tx,
        schoolId,
        admissionId
      );

      if (
        existing.student_id ||
        !["submitted", "under_review"].includes(
          existing.status
        )
      ) {
        throw new StudentError(
          409,
          "Application cannot be edited in its current status"
        );
      }

      await validateAcademicYear(
        tx,
        schoolId,
        data.academic_year_id === undefined
          ? existing.academic_year_id
          : data.academic_year_id
      );

      const {
        date_of_birth,
        application_date,
        ...fields
      } = data;

      return tx.admissions.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: admissionId,
          },
        },

        data: {
          ...fields,

          date_of_birth:
            date_of_birth === undefined
              ? undefined
              : date_of_birth === null
                ? null
                : toDate(date_of_birth),

          application_date: application_date
            ? toDate(application_date)
            : undefined,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// Allowed admission status transitions
const statusTransitions: Record<string, string[]> = {
  submitted: [
    "under_review",
    "approved",
    "rejected",
    "withdrawn",
  ],

  under_review: [
    "submitted",
    "approved",
    "rejected",
    "withdrawn",
  ],

  approved: [
    "under_review",
    "withdrawn",
  ],

  rejected: [
    "under_review",
  ],

  withdrawn: [],

  converted: [],
};

// 5. Update admission status
export async function updateAdmissionStatus(
  schoolId: string,
  admissionId: string,
  data: UpdateAdmissionStatusInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireAdmission(
        tx,
        schoolId,
        admissionId
      );

      if (
        existing.student_id ||
        existing.status === "converted"
      ) {
        throw new StudentError(
          409,
          "Converted admission cannot be changed"
        );
      }

      const allowed =
        statusTransitions[existing.status] ?? [];

      if (
        existing.status !== data.status &&
        !allowed.includes(data.status)
      ) {
        throw new StudentError(
          409,
          "Invalid admission status transition"
        );
      }

      return tx.admissions.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: admissionId,
          },
        },

        data: {
          status: data.status,
          remarks: data.remarks,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// 6. Convert admission into student
export async function convertAdmission(
  schoolId: string,
  admissionId: string,
  data: ConvertAdmissionInput
) {
  return prisma.$transaction(
    async (tx) => {
      const admission = await requireAdmission(
        tx,
        schoolId,
        admissionId
      );

      if (admission.student_id) {
        throw new StudentError(
          409,
          "Admission has already been converted"
        );
      }

      if (admission.status !== "approved") {
        throw new StudentError(
          409,
          "Only approved admissions can be converted"
        );
      }

      if (
        admission.academic_year_id &&
        admission.academic_year_id !==
          data.enrollment.academic_year_id
      ) {
        throw new StudentError(
          400,
          "Enrollment academic year must match admission"
        );
      }

      // Create student and enrollment
      const student = await createStudentRecord(
        tx,
        schoolId,
        {
          ...data,

          date_of_birth:
            data.date_of_birth === undefined
              ? admission.date_of_birth
                ?.toISOString().slice(0, 10) ?? null
              : data.date_of_birth,

          status: "active",
        }
      );

      // Copy existing admission document references
      const documents =
        await tx.admission_documents.findMany({
          where: {
            school_id: schoolId,
            admission_id: admissionId,
          },
        });

      if (documents.length > 0) {
        await tx.student_documents.createMany({
          data: documents.map((document) => ({
            school_id: schoolId,
            student_id: student.id,
            file_asset_id: document.file_asset_id,
            doc_type: document.doc_type,
          })),
        });
      }

      // Mark application as converted
      const updated = await tx.admissions.updateMany({
        where: {
          id: admissionId,
          school_id: schoolId,
          student_id: null,
          status: "approved",
        },

        data: {
          student_id: student.id,
          academic_year_id:
            data.enrollment.academic_year_id,
          status: "converted",
        },
      });

      if (updated.count !== 1) {
        throw new StudentError(
          409,
          "Admission conversion conflict"
        );
      }

      return {
        admission_id: admissionId,
        status: "converted",
        student,
      };
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// 7. Link admission document
export async function addAdmissionDocument(
  schoolId: string,
  admissionId: string,
  data: AdmissionDocumentInput
) {
  return prisma.$transaction(
    async (tx) => {
      const admission = await requireAdmission(
        tx,
        schoolId,
        admissionId
      );

      if (
        admission.student_id ||
        admission.status === "converted"
      ) {
        throw new StudentError(
          409,
          "Link new documents to the student record instead"
        );
      }

      await validateFile(
        tx,
        schoolId,
        data.file_asset_id
      );

      const existing =
        await tx.admission_documents.findFirst({
          where: {
            school_id: schoolId,
            admission_id: admissionId,
            file_asset_id: data.file_asset_id,
          },
        });

      if (existing) {
        throw new StudentError(
          409,
          "Document already linked"
        );
      }

      return tx.admission_documents.create({
        data: {
          school_id: schoolId,
          admission_id: admissionId,
          file_asset_id: data.file_asset_id,
          doc_type: data.doc_type,
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );
}