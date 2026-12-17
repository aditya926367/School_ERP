import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
  toDate,
} from "./student.service";

import type {
  CreateFeeAssignmentInput,
  BulkFeeAssignmentInput,
  FeeAssignmentQueryInput,
  CreateDiscountInput,
  DiscountDecisionInput,
} from "../validations/accountant/fee-assignment.validation";

export type FinanceActor = {
  schoolId: string;
  userId: string;
  roles: string[];
};

// ==========================================
// ACCESS CONTROL
// ==========================================

function requireFinanceAccess(
  actor: FinanceActor
) {
  if (
    !actor.roles.includes("admin") &&
    !actor.roles.includes("accountant")
  ) {
    throw new StudentError(
      403,
      "Finance access required"
    );
  }
}

function requireAdmin(
  actor: FinanceActor
) {
  if (!actor.roles.includes("admin")) {
    throw new StudentError(
      403,
      "Administrator approval required"
    );
  }
}

// ==========================================
// CURRENT SCHOOL DATE
// ==========================================

function todayDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return toDate(
    `${get("year")}-${get("month")}-${get("day")}`
  );
}

// ==========================================
// RESPONSE CONFIGURATION
// ==========================================

const assignmentInclude = {
  students: {
    select: {
      id: true,
      admission_no: true,
      first_name: true,
      last_name: true,
      status: true,
    },
  },

  fee_structures: {
    include: {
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
    },
  },

  student_fee_assignment_items: true,

  fee_discounts: {
    orderBy: {
      created_at: "desc",
    },
  },
} satisfies Prisma.student_fee_assignmentsInclude;

type AssignmentRecord =
  Prisma.student_fee_assignmentsGetPayload<{
    include: typeof assignmentInclude;
  }>;

// ==========================================
// DECIMAL DISCOUNT CALCULATION
// ==========================================

export function calculateDiscount(
  grossAmount: Prisma.Decimal,
  discountType: string,
  value: Prisma.Decimal
) {
  if (value.lessThanOrEqualTo(0)) {
    throw new StudentError(
      400,
      "Discount must be greater than zero"
    );
  }

  let discount: Prisma.Decimal;

  if (discountType === "percentage") {
    if (value.greaterThan(100)) {
      throw new StudentError(
        400,
        "Discount percentage cannot exceed 100"
      );
    }

    discount = grossAmount
      .mul(value)
      .div(100)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  } else if (discountType === "fixed") {
    discount = value;

  } else {
    throw new StudentError(
      400,
      "Invalid discount type"
    );
  }

  if (discount.greaterThan(grossAmount)) {
    throw new StudentError(
      400,
      "Discount cannot exceed assigned fees"
    );
  }

  return discount;
}

// ==========================================
// FORMAT ASSIGNMENT RESPONSE
// ==========================================

function formatAssignment(
  assignment: AssignmentRecord
) {
  const gross = assignment.student_fee_assignment_items
    .reduce(
      (sum, item) => sum.plus(item.amount),
      new Prisma.Decimal(0)
    );

  const approvedDiscount =
    assignment.fee_discounts.find(
      (item) => item.status === "approved"
    );

  const discount = approvedDiscount
    ? calculateDiscount(
        gross,
        approvedDiscount.discount_type,
        approvedDiscount.value
      )
    : new Prisma.Decimal(0);

  return {
    ...assignment,

    gross_amount: gross.toFixed(2),

    discount_amount: discount.toFixed(2),

    net_amount: gross.minus(discount).toFixed(2),

    discount_status:
      approvedDiscount?.status ??
      assignment.fee_discounts.find(
        (item) => item.status === "pending"
      )?.status ??
      null,
  };
}

// ==========================================
// FIND ASSIGNMENT
// ==========================================

export async function requireAssignment(
  tx: Prisma.TransactionClient,
  schoolId: string,
  assignmentId: string
) {
  const assignment =
    await tx.student_fee_assignments.findUnique({
      where: {
        school_id_id: {
          school_id: schoolId,
          id: assignmentId,
        },
      },

      include: assignmentInclude,
    });

  if (!assignment) {
    throw new StudentError(
      404,
      "Student fee assignment not found"
    );
  }

  return assignment;
}

// ==========================================
// VALIDATE FEE STRUCTURE
// ==========================================

async function requireActiveStructure(
  tx: Prisma.TransactionClient,
  schoolId: string,
  structureId: string
) {
  const structure = await tx.fee_structures.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: structureId,
      },
    },

    include: {
      academic_years: true,

      classes: true,

      fee_structure_items: {
        include: {
          fee_heads: true,
        },
      },
    },
  });

  if (!structure) {
    throw new StudentError(
      404,
      "Fee structure not found"
    );
  }

  if (structure.status !== "active") {
    throw new StudentError(
      409,
      "Fee structure is inactive"
    );
  }

  if (structure.academic_years.status === "completed") {
    throw new StudentError(
      409,
      "Academic year is completed"
    );
  }

  if (structure.classes.status !== "active") {
    throw new StudentError(
      409,
      "Class is inactive"
    );
  }

  if (!structure.fee_structure_items.length) {
    throw new StudentError(
      400,
      "Fee structure contains no fee items"
    );
  }

  return structure;
}

type ActiveStructure = Awaited<
  ReturnType<typeof requireActiveStructure>
>;

// ==========================================
// SELECT MANDATORY AND OPTIONAL FEES
// ==========================================

function selectFeeItems(
  structure: ActiveStructure,
  optionalIds: string[]
) {
  const validOptionalIds = new Set(
    structure.fee_structure_items
      .filter((item) => item.fee_heads.is_optional)
      .map((item) => item.fee_head_id)
  );

  if (
    optionalIds.some(
      (id) => !validOptionalIds.has(id)
    )
  ) {
    throw new StudentError(
      400,
      "Invalid optional fee selection"
    );
  }

  const selected = structure.fee_structure_items.filter(
    (item) =>
      !item.fee_heads.is_optional ||
      optionalIds.includes(item.fee_head_id)
  );

  if (!selected.length) {
    throw new StudentError(
      400,
      "At least one fee item is required"
    );
  }

  if (
    selected.some(
      (item) => item.fee_heads.status !== "active"
    )
  ) {
    throw new StudentError(
      409,
      "Selected fee heads must be active"
    );
  }

  const total = selected.reduce(
    (sum, item) => sum.plus(item.amount),
    new Prisma.Decimal(0)
  );

  if (total.lessThanOrEqualTo(0)) {
    throw new StudentError(
      400,
      "Assigned fee total must be positive"
    );
  }

  return selected;
}

// ==========================================
// CREATE ASSIGNMENT RECORD
// ==========================================

async function createAssignmentRecord(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  studentId: string,
  structure: ActiveStructure,
  optionalIds: string[]
) {
  const enrollment =
    await tx.student_enrollments.findFirst({
      where: {
        school_id: actor.schoolId,

        student_id: studentId,

        academic_year_id:
          structure.academic_year_id,

        class_id: structure.class_id,

        status: "active",

        students: {
          status: "active",
        },
      },
    });

  if (!enrollment) {
    throw new StudentError(
      400,
      "Student is not actively enrolled in the fee structure class"
    );
  }

  const duplicate =
    await tx.student_fee_assignments.findFirst({
      where: {
        school_id: actor.schoolId,

        student_id: studentId,

        fee_structure_id: structure.id,

        status: "active",
      },
    });

  if (duplicate) {
    throw new StudentError(
      409,
      "Student already has this active fee assignment"
    );
  }

  const selected = selectFeeItems(
    structure,
    optionalIds
  );

  // Prevent the same fee head being assigned
  // twice through overlapping active structures.

  const overlapping =
    await tx.student_fee_assignment_items.findFirst({
      where: {
        school_id: actor.schoolId,

        fee_head_id: {
          in: selected.map(
            (item) => item.fee_head_id
          ),
        },

        student_fee_assignments: {
          student_id: studentId,

          status: "active",

          fee_structures: {
            academic_year_id:
              structure.academic_year_id,
          },
        },
      },
    });

  if (overlapping) {
    throw new StudentError(
      409,
      "Student already has an active assignment containing one or more of these fee heads"
    );
  }

  const assignment =
    await tx.student_fee_assignments.create({
      data: {
        school_id: actor.schoolId,

        student_id: studentId,

        fee_structure_id: structure.id,

        assigned_by_user_id: actor.userId,

        assigned_date: todayDate(),

        status: "active",
      },
    });

  await tx.student_fee_assignment_items.createMany({
    data: selected.map((item) => ({
      school_id: actor.schoolId,

      assignment_id: assignment.id,

      fee_head_id: item.fee_head_id,

      fee_head_name: item.fee_heads.name,

      amount: item.amount,

      is_optional: item.fee_heads.is_optional,
    })),
  });

  return requireAssignment(
    tx,
    actor.schoolId,
    assignment.id
  );
}

// ==========================================
// 1. INDIVIDUAL FEE ASSIGNMENT
// ==========================================

export async function createFeeAssignment(
  actor: FinanceActor,
  data: CreateFeeAssignmentInput
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {
      const structure = await requireActiveStructure(
        tx,
        actor.schoolId,
        data.fee_structure_id
      );

      const assignment = await createAssignmentRecord(
        tx,
        actor,
        data.student_id,
        structure,
        data.optional_fee_head_ids
      );

      return formatAssignment(assignment);
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 2. BULK FEE ASSIGNMENT
// ==========================================

export async function bulkFeeAssignment(
  actor: FinanceActor,
  data: BulkFeeAssignmentInput
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {
      const structure = await requireActiveStructure(
        tx,
        actor.schoolId,
        data.fee_structure_id
      );

      selectFeeItems(
        structure,
        data.optional_fee_head_ids
      );

      if (data.section_id) {
        const section = await tx.sections.findFirst({
          where: {
            school_id: actor.schoolId,

            id: data.section_id,

            class_id: structure.class_id,

            status: "active",
          },
        });

        if (!section) {
          throw new StudentError(
            400,
            "Invalid section for this fee structure"
          );
        }
      }

      const enrollments =
        await tx.student_enrollments.findMany({
          where: {
            school_id: actor.schoolId,

            academic_year_id:
              structure.academic_year_id,

            class_id: structure.class_id,

            section_id: data.section_id,

            status: "active",

            student_id: data.student_ids
              ? { in: data.student_ids }
              : undefined,

            students: {
              status: "active",
            },
          },

          select: {
            student_id: true,
          },

          take: 101,
        });

      if (!enrollments.length) {
        throw new StudentError(
          404,
          "No eligible students found"
        );
      }

      if (enrollments.length > 100) {
        throw new StudentError(
          400,
          "Select a maximum of 100 students per request"
        );
      }

      if (
        data.student_ids &&
        enrollments.length !== data.student_ids.length
      ) {
        throw new StudentError(
          400,
          "One or more selected students are not eligible"
        );
      }

      const assignments = [];

      for (const enrollment of enrollments) {
        const result = await createAssignmentRecord(
          tx,
          actor,
          enrollment.student_id,
          structure,
          data.optional_fee_head_ids
        );

        assignments.push(
          formatAssignment(result)
        );
      }

      return {
        assigned_count: assignments.length,
        assignments,
      };
    },

    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}

// ==========================================
// 3. GET ALL ASSIGNMENTS
// ==========================================

export async function getFeeAssignments(
  actor: FinanceActor,
  filters: FeeAssignmentQueryInput
) {
  requireFinanceAccess(actor);

  const where:
    Prisma.student_fee_assignmentsWhereInput = {
      school_id: actor.schoolId,

      student_id: filters.student_id,

      fee_structure_id:
        filters.fee_structure_id,

      status: filters.status,

      fee_structures: {
        academic_year_id:
          filters.academic_year_id,

        class_id: filters.class_id,
      },
    };

  const [records, total] = await prisma.$transaction(
    [
      prisma.student_fee_assignments.findMany({
        where,

        include: assignmentInclude,

        skip: (filters.page - 1) * filters.limit,

        take: filters.limit,

        orderBy: [
          { created_at: "desc" },
          { id: "asc" },
        ],
      }),

      prisma.student_fee_assignments.count({
        where,
      }),
    ],
    {
      isolationLevel: "RepeatableRead",
    }
  );

  return {
    assignments: records.map(formatAssignment),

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
// 4. GET ASSIGNMENT BY ID
// ==========================================

export async function getFeeAssignmentById(
  actor: FinanceActor,
  assignmentId: string
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {
      const assignment = await requireAssignment(
        tx,
        actor.schoolId,
        assignmentId
      );

      return formatAssignment(assignment);
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 5. REQUEST FEE DISCOUNT
// ==========================================

export async function createDiscount(
  actor: FinanceActor,
  assignmentId: string,
  data: CreateDiscountInput
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {
      const assignment = await requireAssignment(
        tx,
        actor.schoolId,
        assignmentId
      );

      if (assignment.status !== "active") {
        throw new StudentError(
          409,
          "Fee assignment is inactive"
        );
      }

      const year = await tx.academic_years.findUnique({
        where: {
          school_id_id: {
            school_id: actor.schoolId,
            id: assignment.fee_structures.academic_year_id,
          },
        },
      });

      if (!year || year.status === "completed") {
        throw new StudentError(
          409,
          "Academic year is not writable"
        );
      }

      const existing =
        assignment.fee_discounts.find(
          (item) =>
            item.status === "pending" ||
            item.status === "approved"
        );

      if (existing) {
        throw new StudentError(
          409,
          "Assignment already has a pending or approved discount"
        );
      }

      const gross = assignment.student_fee_assignment_items
        .reduce(
          (sum, item) => sum.plus(item.amount),
          new Prisma.Decimal(0)
        );

      const value = new Prisma.Decimal(data.value);

      const discountAmount = calculateDiscount(
        gross,
        data.discount_type,
        value
      );

      if (discountAmount.lessThanOrEqualTo(0)) {
        throw new StudentError(
          400,
          "Calculated discount must be positive"
        );
      }

      const discount = await tx.fee_discounts.create({
        data: {
          school_id: actor.schoolId,

          student_id: assignment.student_id,

          assignment_id: assignmentId,

          discount_type: data.discount_type,

          value,

          reason: data.reason,

          requested_by_user_id: actor.userId,

          status: "pending",
        },
      });

      return {
        ...discount,

        gross_amount: gross.toFixed(2),

        proposed_discount:
          discountAmount.toFixed(2),

        proposed_net_amount:
          gross.minus(discountAmount).toFixed(2),
      };
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. APPROVE OR REJECT DISCOUNT
// ==========================================

export async function decideDiscount(
  actor: FinanceActor,
  discountId: string,
  data: DiscountDecisionInput
) {
  requireAdmin(actor);

  return prisma.$transaction(
    async (tx) => {
      const discount = await tx.fee_discounts.findFirst({
        where: {
          id: discountId,

          school_id: actor.schoolId,

          assignment_id: {
            not: null,
          },
        },
      });

      if (!discount || !discount.assignment_id) {
        throw new StudentError(
          404,
          "Discount request not found"
        );
      }

      if (discount.status !== "pending") {
        throw new StudentError(
          409,
          "Only pending discount requests can be processed"
        );
      }

      const assignment = await requireAssignment(
        tx,
        actor.schoolId,
        discount.assignment_id
      );

      if (assignment.status !== "active") {
        throw new StudentError(
          409,
          "Fee assignment is inactive"
        );
      }

      const year = await tx.academic_years.findUnique({
        where: {
          school_id_id: {
            school_id: actor.schoolId,
            id: assignment.fee_structures.academic_year_id,
          },
        },
      });

      if (!year || year.status === "completed") {
        throw new StudentError(
          409,
          "Academic year is not writable"
        );
      }

      if (data.status === "approved") {
        const gross = assignment.student_fee_assignment_items
          .reduce(
            (sum, item) => sum.plus(item.amount),
            new Prisma.Decimal(0)
          );

        calculateDiscount(
          gross,
          discount.discount_type,
          discount.value
        );
      }

      const result = await tx.fee_discounts.updateMany({
        where: {
          id: discountId,

          school_id: actor.schoolId,

          status: "pending",
        },

        data: {
          status: data.status,

          approved_by_user_id:
            data.status === "approved"
              ? actor.userId
              : null,

          approved_at:
            data.status === "approved"
              ? new Date()
              : null,

          rejection_reason:
            data.status === "rejected"
              ? data.rejection_reason
              : null,
        },
      });

      if (result.count !== 1) {
        throw new StudentError(
          409,
          "Discount status has already changed"
        );
      }

      const updated = await requireAssignment(
        tx,
        actor.schoolId,
        assignment.id
      );

      return formatAssignment(updated);
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 7. CANCEL PENDING DISCOUNT
// ==========================================

export async function cancelDiscount(
  actor: FinanceActor,
  discountId: string
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {
      const discount = await tx.fee_discounts.findFirst({
        where: {
          school_id: actor.schoolId,

          id: discountId,

          status: "pending",

          assignment_id: {
            not: null,
          },
        },
      });

      if (!discount) {
        throw new StudentError(
          404,
          "Pending discount not found"
        );
      }

      if (
        !actor.roles.includes("admin") &&
        discount.requested_by_user_id !== actor.userId
      ) {
        throw new StudentError(
          403,
          "Cannot cancel another user's request"
        );
      }

      const result = await tx.fee_discounts.updateMany({
        where: {
          school_id: actor.schoolId,

          id: discountId,

          status: "pending",
        },

        data: {
          status: "cancelled",
        },
      });

      if (result.count !== 1) {
        throw new StudentError(
          409,
          "Discount status has already changed"
        );
      }

      return {
        discount_id: discountId,

        status: "cancelled",
      };
    },

    {
      isolationLevel: "Serializable",
    }
  );
}