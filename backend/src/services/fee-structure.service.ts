import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import { StudentError } from "./student.service";

import type {
  CreateFeeHeadInput,
  UpdateFeeHeadInput,
  FeeHeadQueryInput,
  CreateFeeStructureInput,
  AddFeeStructureItemsInput,
  UpdateFeeStructureInput,
  FeeStructureQueryInput,
  FeeStatus,
} from "../validations/accountant/fee-structure.validation";

// ==========================================
// COMMON RESPONSE
// ==========================================

const feeStructureInclude = {
  academic_years: {
    select: {
      id: true,
      name: true,
    },
  },

  classes: {
    select: {
      id: true,
      name: true,
    },
  },

  fee_structure_items: {
    include: {
      fee_heads: {
        select: {
          id: true,
          name: true,
          code: true,
          is_optional: true,
          status: true,
        },
      },
    },

    orderBy: {
      fee_heads: {
        name: "asc",
      },
    },
  },
} satisfies Prisma.fee_structuresInclude;

type FeeStructureRecord =
  Prisma.fee_structuresGetPayload<{
    include: typeof feeStructureInclude;
  }>;

// ==========================================
// CALCULATE FEE STRUCTURE AMOUNT
// ==========================================

function formatFeeStructure(
  structure: FeeStructureRecord
) {
  let total = new Prisma.Decimal(0);

  let mandatoryTotal = new Prisma.Decimal(0);

  let optionalTotal = new Prisma.Decimal(0);

  const items = structure.fee_structure_items.map(
    (item) => {
      total = total.plus(item.amount);

      if (item.fee_heads.is_optional) {
        optionalTotal = optionalTotal.plus(
          item.amount
        );
      } else {
        mandatoryTotal = mandatoryTotal.plus(
          item.amount
        );
      }

      return {
        ...item,
        amount: item.amount.toFixed(2),
      };
    }
  );

  return {
    ...structure,

    fee_structure_items: items,

    total_amount: total.toFixed(2),

    mandatory_amount:
      mandatoryTotal.toFixed(2),

    optional_amount:
      optionalTotal.toFixed(2),
  };
}

// ==========================================
// HELPER: REQUIRE FEE HEAD
// ==========================================

async function requireFeeHead(
  tx: Prisma.TransactionClient,
  schoolId: string,
  feeHeadId: string
) {
  const head = await tx.fee_heads.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: feeHeadId,
      },
    },
  });

  if (!head) {
    throw new StudentError(
      404,
      "Fee head not found"
    );
  }

  return head;
}

// ==========================================
// HELPER: REQUIRE FEE STRUCTURE
// ==========================================

async function requireFeeStructure(
  tx: Prisma.TransactionClient,
  schoolId: string,
  structureId: string
) {
  const structure =
    await tx.fee_structures.findUnique({
      where: {
        school_id_id: {
          school_id: schoolId,
          id: structureId,
        },
      },

      include: feeStructureInclude,
    });

  if (!structure) {
    throw new StudentError(
      404,
      "Fee structure not found"
    );
  }

  return structure;
}

// ==========================================
// HELPER: VALIDATE YEAR AND CLASS
// ==========================================

async function validateYearAndClass(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  classId: string
) {
  const year = await tx.academic_years.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: yearId,
      },
    },
  });

  if (!year) {
    throw new StudentError(
      404,
      "Academic year not found"
    );
  }

  if (year.status === "completed") {
    throw new StudentError(
      409,
      "Academic year is completed"
    );
  }

  const schoolClass = await tx.classes.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: classId,
      },
    },
  });

  if (!schoolClass) {
    throw new StudentError(
      404,
      "Class not found"
    );
  }

  if (schoolClass.status !== "active") {
    throw new StudentError(
      409,
      "Class must be active"
    );
  }
}

// ==========================================
// HELPER: VALIDATE FEE ITEMS
// ==========================================

async function validateFeeItems(
  tx: Prisma.TransactionClient,
  schoolId: string,
  items: {
    fee_head_id: string;
    amount: number | Prisma.Decimal;
  }[]
) {
  const headIds = items.map(
    (item) => item.fee_head_id
  );

  if (new Set(headIds).size !== headIds.length) {
    throw new StudentError(
      400,
      "Duplicate fee heads are not allowed"
    );
  }

  const heads = await tx.fee_heads.findMany({
    where: {
      school_id: schoolId,

      id: {
        in: headIds,
      },

      status: "active",
    },

    select: {
      id: true,
    },
  });

  if (heads.length !== headIds.length) {
    throw new StudentError(
      400,
      "One or more fee heads are invalid or inactive"
    );
  }

  const total = items.reduce(
    (sum, item) => sum.plus(item.amount),
    new Prisma.Decimal(0)
  );

  if (total.lessThanOrEqualTo(0)) {
    throw new StudentError(
      400,
      "Fee structure total must be greater than zero"
    );
  }

  if (total.greaterThan("9999999999.99")) {
    throw new StudentError(
      400,
      "Fee structure total exceeds supported amount"
    );
  }
}

// ==========================================
// 1. GET FEE HEADS
// ==========================================

export async function getFeeHeads(
  schoolId: string,
  filters: FeeHeadQueryInput
) {
  const where: Prisma.fee_headsWhereInput = {
    school_id: schoolId,
    status: filters.status,
  };

  if (filters.search) {
    where.OR = [
      {
        name: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
      {
        code: {
          contains: filters.search,
          mode: "insensitive",
        },
      },
    ];
  }

  const [heads, total] = await prisma.$transaction(
    [
      prisma.fee_heads.findMany({
        where,

        skip: (filters.page - 1) * filters.limit,

        take: filters.limit,

        orderBy: [
          { name: "asc" },
          { id: "asc" },
        ],
      }),

      prisma.fee_heads.count({
        where,
      }),
    ],

    {
      isolationLevel: "RepeatableRead",
    }
  );

  return {
    fee_heads: heads,

    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,

      totalPages: Math.ceil(
        total / filters.limit
      ),
    },
  };
}

// ==========================================
// 2. GET FEE HEAD BY ID
// ==========================================

export async function getFeeHeadById(
  schoolId: string,
  feeHeadId: string
) {
  return requireFeeHead(
    prisma,
    schoolId,
    feeHeadId
  );
}

// ==========================================
// 3. CREATE FEE HEAD
// ==========================================

export async function createFeeHead(
  schoolId: string,
  data: CreateFeeHeadInput
) {
  return prisma.fee_heads.create({
    data: {
      school_id: schoolId,
      ...data,
      status: "active",
    },
  });
}

// ==========================================
// 4. UPDATE FEE HEAD
// ==========================================

export async function updateFeeHead(
  schoolId: string,
  feeHeadId: string,
  data: UpdateFeeHeadInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireFeeHead(
        tx,
        schoolId,
        feeHeadId
      );

      if (
        data.is_optional !== undefined &&
        data.is_optional !== existing.is_optional
      ) {
        const used =
          await tx.fee_structure_items.count({
            where: {
              school_id: schoolId,
              fee_head_id: feeHeadId,
            },
          });

        const invoiced =
          await tx.invoice_items.count({
            where: {
              school_id: schoolId,
              fee_head_id: feeHeadId,
            },
          });

        if (used > 0 || invoiced > 0) {
          throw new StudentError(
            409,
            "Cannot change optional status after the fee head is used"
          );
        }
      }

      return tx.fee_heads.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: feeHeadId,
          },
        },

        data,
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 5. UPDATE FEE HEAD STATUS
// ==========================================

export async function updateFeeHeadStatus(
  schoolId: string,
  feeHeadId: string,
  status: FeeStatus
) {
  return prisma.$transaction(
    async (tx) => {
      await requireFeeHead(
        tx,
        schoolId,
        feeHeadId
      );

      if (status === "inactive") {
        const used =
          await tx.fee_structure_items.count({
            where: {
              school_id: schoolId,
              fee_head_id: feeHeadId,

              fee_structures: {
                status: "active",
              },
            },
          });

        if (used > 0) {
          throw new StudentError(
            409,
            "Fee head is used by an active fee structure"
          );
        }
      }

      return tx.fee_heads.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: feeHeadId,
          },
        },

        data: {
          status,
        },
      });
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. GET FEE STRUCTURES
// ==========================================

export async function getFeeStructures(
  schoolId: string,
  filters: FeeStructureQueryInput
) {
  const where: Prisma.fee_structuresWhereInput = {
    school_id: schoolId,

    academic_year_id:
      filters.academic_year_id,

    class_id: filters.class_id,

    frequency: filters.frequency,

    status: filters.status,
  };

  if (filters.search) {
    where.name = {
      contains: filters.search,
      mode: "insensitive",
    };
  }

  const [structures, total] =
    await prisma.$transaction(
      [
        prisma.fee_structures.findMany({
          where,

          include: feeStructureInclude,

          skip: (filters.page - 1) * filters.limit,

          take: filters.limit,

          orderBy: [
            { created_at: "desc" },
            { id: "asc" },
          ],
        }),

        prisma.fee_structures.count({
          where,
        }),
      ],

      {
        isolationLevel: "RepeatableRead",
      }
    );

  return {
    fee_structures:
      structures.map(formatFeeStructure),

    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,

      totalPages: Math.ceil(
        total / filters.limit
      ),
    },
  };
}

// ==========================================
// 7. GET FEE STRUCTURE BY ID
// ==========================================

export async function getFeeStructureById(
  schoolId: string,
  structureId: string
) {
  const structure = await requireFeeStructure(
    prisma,
    schoolId,
    structureId
  );

  return formatFeeStructure(structure);
}

// ==========================================
// 8. CREATE FEE STRUCTURE
// ==========================================

export async function createFeeStructure(
  schoolId: string,
  data: CreateFeeStructureInput
) {
  return prisma.$transaction(
    async (tx) => {
      await validateYearAndClass(
        tx,
        schoolId,
        data.academic_year_id,
        data.class_id
      );

      await validateFeeItems(
        tx,
        schoolId,
        data.items
      );

      // One fee structure per class + academic year: further fee heads
      // are added into it (POST /fee-structures/:id/items), not a new row.
      const classStructure =
        await tx.fee_structures.findFirst({
          where: {
            school_id: schoolId,
            academic_year_id: data.academic_year_id,
            class_id: data.class_id,
            status: "active",
          },
          select: {
            name: true,
            classes: { select: { name: true } },
            academic_years: { select: { name: true } },
          },
        });

      if (classStructure) {
        throw new StudentError(
          409,
          `${classStructure.classes.name} already has a fee structure for ${classStructure.academic_years.name} ("${classStructure.name}"). Add the fee heads to it instead.`
        );
      }

      const duplicate =
        await tx.fee_structures.findFirst({
          where: {
            school_id: schoolId,

            academic_year_id:
              data.academic_year_id,

            class_id: data.class_id,

            name: {
              equals: data.name,
              mode: "insensitive",
            },
          },
        });

      if (duplicate) {
        throw new StudentError(
          409,
          "Fee structure name already exists"
        );
      }

      const structure =
        await tx.fee_structures.create({
          data: {
            school_id: schoolId,

            academic_year_id:
              data.academic_year_id,

            class_id: data.class_id,

            name: data.name,

            description: data.description,

            frequency: data.frequency,

            due_day: data.due_day,

            status: "active",
          },
        });

      await tx.fee_structure_items.createMany({
        data: data.items.map((item) => ({
          school_id: schoolId,

          fee_structure_id: structure.id,

          fee_head_id: item.fee_head_id,

          amount: new Prisma.Decimal(
            item.amount
          ),
        })),
      });

      const created = await requireFeeStructure(
        tx,
        schoolId,
        structure.id
      );

      return formatFeeStructure(created);
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 8b. ADD FEE HEADS TO A STRUCTURE
// ==========================================

// New heads also go to students already assigned to the structure
// (compulsory heads only; optional heads stay opt-in per student).
// Bills already generated are not changed.
export async function addFeeStructureItems(
  schoolId: string,
  structureId: string,
  data: AddFeeStructureItemsInput
) {
  return prisma.$transaction(
    async (tx) => {
      const structure = await requireFeeStructure(
        tx,
        schoolId,
        structureId
      );

      if (structure.status !== "active") {
        throw new StudentError(
          409,
          "Activate the fee structure before adding fee heads"
        );
      }

      await validateYearAndClass(
        tx,
        schoolId,
        structure.academic_year_id,
        structure.class_id
      );

      await validateFeeItems(tx, schoolId, data.items);

      const existingHeads = new Set(
        structure.fee_structure_items.map(
          (item) => item.fee_head_id
        )
      );

      const repeated = data.items.filter((item) =>
        existingHeads.has(item.fee_head_id)
      );

      if (repeated.length) {
        throw new StudentError(
          409,
          "One or more fee heads are already in this fee structure"
        );
      }

      const newTotal = structure.fee_structure_items
        .reduce(
          (sum, item) => sum.plus(item.amount),
          new Prisma.Decimal(0)
        )
        .plus(
          data.items.reduce(
            (sum, item) => sum.plus(item.amount),
            new Prisma.Decimal(0)
          )
        );

      if (newTotal.greaterThan("9999999999.99")) {
        throw new StudentError(
          400,
          "Fee structure total exceeds supported amount"
        );
      }

      await tx.fee_structure_items.createMany({
        data: data.items.map((item) => ({
          school_id: schoolId,
          fee_structure_id: structureId,
          fee_head_id: item.fee_head_id,
          amount: new Prisma.Decimal(item.amount),
        })),
      });

      // Copy compulsory heads into the active assignments
      const heads = await tx.fee_heads.findMany({
        where: {
          school_id: schoolId,
          id: { in: data.items.map((item) => item.fee_head_id) },
        },
        select: { id: true, name: true, is_optional: true },
      });

      const headById = new Map(
        heads.map((head) => [head.id, head])
      );

      const compulsory = data.items.filter(
        (item) => !headById.get(item.fee_head_id)?.is_optional
      );

      if (compulsory.length) {
        const assignments =
          await tx.student_fee_assignments.findMany({
            where: {
              school_id: schoolId,
              fee_structure_id: structureId,
              status: "active",
            },
            select: { id: true },
          });

        if (assignments.length) {
          await tx.student_fee_assignment_items.createMany({
            data: assignments.flatMap((assignment) =>
              compulsory.map((item) => ({
                school_id: schoolId,
                assignment_id: assignment.id,
                fee_head_id: item.fee_head_id,
                amount: new Prisma.Decimal(item.amount),
                fee_head_name:
                  headById.get(item.fee_head_id)?.name ?? "Fee",
                is_optional: false,
              }))
            ),
            skipDuplicates: true,
          });
        }
      }

      await tx.fee_structures.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: structureId,
          },
        },
        data: { updated_at: new Date() },
      });

      const updated = await requireFeeStructure(
        tx,
        schoolId,
        structureId
      );

      return formatFeeStructure(updated);
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 9. UPDATE FEE STRUCTURE METADATA
// ==========================================

export async function updateFeeStructure(
  schoolId: string,
  structureId: string,
  data: UpdateFeeStructureInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireFeeStructure(
        tx,
        schoolId,
        structureId
      );

      await validateYearAndClass(
        tx,
        schoolId,
        existing.academic_year_id,
        existing.class_id
      );

      if (data.name) {
        const duplicate =
          await tx.fee_structures.findFirst({
            where: {
              school_id: schoolId,

              academic_year_id:
                existing.academic_year_id,

              class_id: existing.class_id,

              id: {
                not: structureId,
              },

              name: {
                equals: data.name,
                mode: "insensitive",
              },
            },
          });

        if (duplicate) {
          throw new StudentError(
            409,
            "Fee structure name already exists"
          );
        }
      }

      const structure =
        await tx.fee_structures.update({
          where: {
            school_id_id: {
              school_id: schoolId,
              id: structureId,
            },
          },

          data: {
            ...data,
            updated_at: new Date(),
          },

          include: feeStructureInclude,
        });

      return formatFeeStructure(structure);
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 10. UPDATE FEE STRUCTURE STATUS
// ==========================================

export async function updateFeeStructureStatus(
  schoolId: string,
  structureId: string,
  status: FeeStatus
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireFeeStructure(
        tx,
        schoolId,
        structureId
      );

      if (status === "active") {
        await validateYearAndClass(
          tx,
          schoolId,
          existing.academic_year_id,
          existing.class_id
        );

        await validateFeeItems(
          tx,
          schoolId,
          existing.fee_structure_items
        );

        // Keep one active structure per class + academic year
        if (existing.status !== "active") {
          const other = await tx.fee_structures.findFirst({
            where: {
              school_id: schoolId,
              academic_year_id: existing.academic_year_id,
              class_id: existing.class_id,
              status: "active",
              id: { not: structureId },
            },
            select: { name: true },
          });

          if (other) {
            throw new StudentError(
              409,
              `This class already has an active fee structure for the year ("${other.name}"). Add the fee heads to it instead.`
            );
          }
        }
      }

      const structure =
        await tx.fee_structures.update({
          where: {
            school_id_id: {
              school_id: schoolId,
              id: structureId,
            },
          },

          data: {
            status,
            updated_at: new Date(),
          },

          include: feeStructureInclude,
        });

      return formatFeeStructure(structure);
    },

    {
      isolationLevel: "Serializable",
    }
  );
}