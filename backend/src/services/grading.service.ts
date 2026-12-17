import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";

import { StudentError } from "./student.service";

import type {
  CreateGradingInput,
  UpdateGradingInput,
} from "../validations/admin/grading.validation";

export const gradingInclude = {
  grading_scale_items: {
    orderBy: {
      min_percentage: "desc",
    },
  },
} satisfies Prisma.grading_scalesInclude;

export async function requireGrading(
  tx: Prisma.TransactionClient,
  schoolId: string,
  scaleId: string
) {
  const scale = await tx.grading_scales.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: scaleId,
      },
    },

    include: gradingInclude,
  });

  if (!scale) {
    throw new StudentError(404, "Grading scale not found");
  }

  return scale;
}

export function calculateGrade(
  percentage: Prisma.Decimal | number,
  items: {
    grade: string;
    min_percentage: Prisma.Decimal;
  }[]
): string | null {
  const value = new Prisma.Decimal(percentage);

  const sorted = [...items].sort(
    (a, b) =>
      b.min_percentage.comparedTo(a.min_percentage)
  );

  const matching = sorted.find(
    (item) =>
      value.greaterThanOrEqualTo(item.min_percentage)
  );

  return matching?.grade ?? null;
}

export async function getGradingScales(
  schoolId: string
) {
  return prisma.grading_scales.findMany({
    where: {
      school_id: schoolId,
    },

    include: gradingInclude,

    orderBy: {
      name: "asc",
    },
  });
}

export async function getGradingById(
  schoolId: string,
  scaleId: string
) {
  return requireGrading(prisma, schoolId, scaleId);
}

export async function createGrading(
  schoolId: string,
  data: CreateGradingInput
) {
  return prisma.$transaction(
    async (tx) => {
      const scale = await tx.grading_scales.create({
        data: {
          school_id: schoolId,
          name: data.name,
          description: data.description,
        },
      });

      await tx.grading_scale_items.createMany({
        data: data.items.map((item) => ({
          school_id: schoolId,
          grading_scale_id: scale.id,
          grade: item.grade,
          min_percentage: item.min_percentage,
          remarks: item.remarks,
        })),
      });

      return requireGrading(tx, schoolId, scale.id);
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

export async function updateGrading(
  schoolId: string,
  scaleId: string,
  data: UpdateGradingInput
) {
  return prisma.$transaction(
    async (tx) => {
      await requireGrading(tx, schoolId, scaleId);

      const used = await tx.exams.count({
        where: {
          school_id: schoolId,
          grading_scale_id: scaleId,
          status: {
            not: "planned",
          },
        },
      });

      if (used > 0) {
        throw new StudentError(
          409,
          "Grading scale is locked by scheduled or completed exams"
        );
      }

      await tx.grading_scales.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: scaleId,
          },
        },

        data: {
          name: data.name,
          description: data.description,
          updated_at: new Date(),
        },
      });

      if (data.items) {
        await tx.grading_scale_items.deleteMany({
          where: {
            school_id: schoolId,
            grading_scale_id: scaleId,
          },
        });

        await tx.grading_scale_items.createMany({
          data: data.items.map((item) => ({
            school_id: schoolId,
            grading_scale_id: scaleId,
            ...item,
          })),
        });
      }

      return requireGrading(tx, schoolId, scaleId);
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

export async function updateGradingStatus(
  schoolId: string,
  scaleId: string,
  status: "active" | "inactive"
) {
  return prisma.grading_scales.update({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: scaleId,
      },
    },

    data: {
      status,
      updated_at: new Date(),
    },
  });
}