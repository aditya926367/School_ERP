import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  PayslipQueryInput,
  PersonalPayslipQueryInput,
} from "../validations/accountant/payslip.validation";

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

// ==========================================
// RESOLVE AUTHENTICATED EMPLOYEE
// ==========================================

async function resolveEmployee(
  tx: Prisma.TransactionClient,
  actor: FinanceActor
) {

  const employee = await tx.staff.findFirst({
    where: {

      school_id: actor.schoolId,

      user_id: actor.userId,

      status: "active",

      users: {
        status: "active",
      },
    },

    select: {
      id: true,
      staff_code: true,
      first_name: true,
      last_name: true,
      designation: true,
    },
  });

  if (!employee) {

    throw new StudentError(
      403,
      "No active employee account is linked"
    );
  }

  return employee;
}

// ==========================================
// PAYSLIP RECORD
// ==========================================

interface PayslipRecord {

  id: string;
  payroll_run_id: string;
  staff_id: string;
  staff_code: string;
  staff_name: string;
  staff_type: string;
  designation: string | null;

  payroll_month: Date;
  approved_at: Date | null;

  working_days: number;

  present_days: string;
  absent_days: string;
  leave_days: string;
  unpaid_days: string;

  basic: string;
  allowances: string;
  configured_deductions: string;
  loss_of_pay: string;

  additional_earnings: string;
  additional_deductions: string;

  gross_pay: string;
  deductions: string;
  net_pay: string;

  paid_amount: string;
  outstanding_amount: string;

  payment_status: string;

  salary_structure_id: string | null;

  remarks: string | null;
}

// ==========================================
// BUILD PAYSLIP QUERY
// ==========================================

function buildPayslipQuery(
  schoolId: string,
  filters: PayslipQueryInput,
  employeeId?: string
) {

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      i.school_id = ${schoolId}::uuid
    `,

    Prisma.sql`
      r.status = 'approved'
    `,

    Prisma.sql`
      r.approved_at IS NOT NULL
    `,

    Prisma.sql`
      i.salary_structure_id IS NOT NULL
    `,

    Prisma.sql`
      i.salary_snapshot IS NOT NULL
    `,
  ];

  // Employee access is always restricted
  // to the authenticated staff record.

  const staffId =
    employeeId ?? filters.staff_id;

  if (staffId) {

    conditions.push(
      Prisma.sql`
        i.staff_id = ${staffId}::uuid
      `
    );
  }

  if (filters.payroll_month) {

    conditions.push(
      Prisma.sql`
        r.payroll_month =
          ${filters.payroll_month}::date
      `
    );
  }

  if (filters.payroll_run_id) {

    conditions.push(
      Prisma.sql`
        i.payroll_run_id =
          ${filters.payroll_run_id}::uuid
      `
    );
  }

  if (filters.staff_type) {

    conditions.push(
      Prisma.sql`
        s.staff_type = ${filters.staff_type}
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (
          s.staff_code ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            s.first_name,
            s.last_name
          ) ILIKE ${search}

          OR s.designation ILIKE ${search}
        )

      `
    );
  }

  const statusFilter =
    filters.payment_status

      ? Prisma.sql`
          WHERE payment_status =
            ${filters.payment_status}
        `

      : Prisma.empty;

  return Prisma.sql`

    WITH paid_amounts AS (

      SELECT
        school_id,
        payroll_item_id,
        SUM(amount) AS paid_amount

      FROM school_erp.salary_payments

      WHERE school_id = ${schoolId}::uuid

      GROUP BY
        school_id,
        payroll_item_id
    ),

    payslips AS (

      SELECT

        i.id,

        i.payroll_run_id,

        i.staff_id,

        s.staff_code,

        CONCAT_WS(
          ' ',
          s.first_name,
          s.last_name
        ) AS staff_name,

        s.staff_type,

        s.designation,

        r.payroll_month,

        r.approved_at,

        r.working_days,

        i.present_days::text,

        i.absent_days::text,

        i.leave_days::text,

        i.unpaid_days::text,

        i.basic::text,

        i.allowances::text,

        i.configured_deductions::text,

        i.loss_of_pay::text,

        i.additional_earnings::text,

        i.additional_deductions::text,

        i.gross_pay::text,

        i.deductions::text,

        i.net_pay::text,

        i.salary_structure_id,

        i.remarks,

        COALESCE(
          p.paid_amount, 0
        )::text AS paid_amount,

        GREATEST(
          i.net_pay -
            COALESCE(p.paid_amount, 0),
          0
        )::text AS outstanding_amount,

        CASE

          WHEN COALESCE(
            p.paid_amount, 0
          ) > i.net_pay
            THEN 'inconsistent'

          WHEN COALESCE(
            p.paid_amount, 0
          ) = i.net_pay
            THEN 'paid'

          WHEN COALESCE(
            p.paid_amount, 0
          ) > 0
            THEN 'partially_paid'

          ELSE 'unpaid'

        END AS payment_status

      FROM school_erp.payroll_items i

      INNER JOIN school_erp.payroll_runs r

        ON r.school_id = i.school_id

        AND r.id = i.payroll_run_id

      INNER JOIN school_erp.staff s

        ON s.school_id = i.school_id

        AND s.id = i.staff_id

      LEFT JOIN paid_amounts p

        ON p.school_id = i.school_id

        AND p.payroll_item_id = i.id

      WHERE
        ${Prisma.join(conditions, " AND ")}
    ),

    filtered_payslips AS (

      SELECT *

      FROM payslips

      ${statusFilter}
    )

  `;
}

// ==========================================
// GENERATE STABLE PAYSLIP NUMBER
// ==========================================

function getPayslipNumber(
  record: PayslipRecord
) {

  const month = record.payroll_month
    .toISOString()
    .slice(0, 7)
    .replace("-", "");

  return `PS-${month}-${
    record.id.replace(/-/g, "").toUpperCase()
  }`;
}

// ==========================================
// FORMAT PAYSLIP LIST
// ==========================================

function formatPayslip(
  record: PayslipRecord,
  personal = false
) {

  return {

    id: record.id,

    payslip_no:
      getPayslipNumber(record),

    payroll_run_id:
      record.payroll_run_id,

    staff_id:
      record.staff_id,

    staff_code:
      record.staff_code,

    staff_name:
      record.staff_name,

    staff_type:
      record.staff_type,

    designation:
      record.designation,

    payroll_month:
      record.payroll_month
        .toISOString()
        .slice(0, 7),

    approved_at:
      record.approved_at,

    attendance: {

      working_days:
        record.working_days,

      present_days:
        record.present_days,

      absent_days:
        record.absent_days,

      leave_days:
        record.leave_days,

      unpaid_days:
        record.unpaid_days,
    },

    salary: {

      basic:
        record.basic,

      allowances:
        record.allowances,

      additional_earnings:
        record.additional_earnings,

      gross_pay:
        record.gross_pay,

      configured_deductions:
        record.configured_deductions,

      loss_of_pay:
        record.loss_of_pay,

      additional_deductions:
        record.additional_deductions,

      total_deductions:
        record.deductions,

      net_pay:
        record.net_pay,
    },

    payment: {

      paid_amount:
        record.paid_amount,

      outstanding_amount:
        record.outstanding_amount,

      payment_status:
        record.payment_status,
    },

    ...(personal
      ? {}
      : { remarks: record.remarks }),
  };
}

// ==========================================
// SHARED PAYSLIP LIST
// ==========================================

async function listPayslips(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  filters: PayslipQueryInput,
  employeeId?: string
) {

  const baseQuery = buildPayslipQuery(
    actor.schoolId,
    filters,
    employeeId
  );

  const offset =
    (filters.page - 1) * filters.limit;

  const records =
    await tx.$queryRaw<PayslipRecord[]>(
      Prisma.sql`

        ${baseQuery}

        SELECT *

        FROM filtered_payslips

        ORDER BY
          payroll_month DESC,
          staff_code ASC,
          id ASC

        LIMIT ${filters.limit}

        OFFSET ${offset}

      `
    );

  const counts =
    await tx.$queryRaw<
      { total: number }[]
    >(
      Prisma.sql`

        ${baseQuery}

        SELECT
          COUNT(*)::integer AS total

        FROM filtered_payslips

      `
    );

  const total =
    counts[0]?.total ?? 0;

  return {

    payslips: records.map(
      (record) =>
        formatPayslip(
          record,
          Boolean(employeeId)
        )
    ),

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
// 1. GET ALL PAYSLIPS
// ==========================================

export async function getPayslips(
  actor: FinanceActor,
  filters: PayslipQueryInput
) {

  requireFinanceAccess(actor);

  return prisma.$transaction(

    (tx) =>
      listPayslips(
        tx,
        actor,
        filters
      ),

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 2. GET PERSONAL PAYSLIP HISTORY
// ==========================================

export async function getMyPayslips(
  actor: FinanceActor,
  filters: PersonalPayslipQueryInput
) {

  return prisma.$transaction(

    async (tx) => {

      const employee =
        await resolveEmployee(
          tx,
          actor
        );

      return listPayslips(

        tx,

        actor,

        filters,

        employee.id
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// BUILD COMPLETE PAYSLIP
// ==========================================

async function buildPayslip(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  payslipId: string,
  employeeId?: string
) {

  const baseQuery =
    buildPayslipQuery(
      actor.schoolId,
      {
        page: 1,
        limit: 1,
      },
      employeeId
    );

  const records =
    await tx.$queryRaw<PayslipRecord[]>(
      Prisma.sql`

        ${baseQuery}

        SELECT *

        FROM filtered_payslips

        WHERE id = ${payslipId}::uuid

      `
    );

  const record = records[0];

  if (!record) {

    throw new StudentError(
      404,
      "Approved payslip not found"
    );
  }

  if (
    record.payment_status === "inconsistent"
  ) {

    throw new StudentError(
      409,
      "Salary payment requires reconciliation"
    );
  }

  // Retrieve school information.

  const school = await tx.schools.findFirst({
    where: {
      id: actor.schoolId,
    },

    select: {
      id: true,
      name: true,
      school_code: true,
      address: true,
      phone: true,
      email: true,
      logo_url: true,
      currency: true,
    },
  });

  if (!school) {

    throw new StudentError(
      404,
      "School not found"
    );
  }

  // Retrieve original payroll salary snapshot.

  const breakdownRows =
    await tx.$queryRaw<
      {
        hra: string | null;
        transport_allowance: string | null;
        medical_allowance: string | null;
        other_allowance: string | null;

        pf_deduction: string | null;
        esi_deduction: string | null;
        tds_deduction: string | null;
        professional_tax: string | null;
        other_deduction: string | null;
      }[]
    >(
      Prisma.sql`

        SELECT

          salary_snapshot ->> 'hra'
            AS hra,

          salary_snapshot ->> 'transport_allowance'
            AS transport_allowance,

          salary_snapshot ->> 'medical_allowance'
            AS medical_allowance,

          salary_snapshot ->> 'other_allowance'
            AS other_allowance,

          salary_snapshot ->> 'pf_deduction'
            AS pf_deduction,

          salary_snapshot ->> 'esi_deduction'
            AS esi_deduction,

          salary_snapshot ->> 'tds_deduction'
            AS tds_deduction,

          salary_snapshot ->> 'professional_tax'
            AS professional_tax,

          salary_snapshot ->> 'other_deduction'
            AS other_deduction

        FROM school_erp.payroll_items

        WHERE school_id = ${actor.schoolId}::uuid

        AND id = ${record.id}::uuid

      `
    );

  const snapshot = breakdownRows[0];

  if (
    !snapshot ||
    Object.values(snapshot).some(
      (value) => value === null
    )
  ) {

    throw new StudentError(
      409,
      "Salary snapshot is incomplete"
    );
  }

  // Ensure the detailed snapshot matches
  // the stored payroll calculation.

  const sumAmounts = (
    values: (string | null)[]
  ) =>
    values.reduce(
      (sum, value) =>
        sum.plus(value ?? "0"),

      new Prisma.Decimal(0)
    );

  const allowanceTotal = sumAmounts([
    snapshot.hra,
    snapshot.transport_allowance,
    snapshot.medical_allowance,
    snapshot.other_allowance,
  ]);

  const deductionTotal = sumAmounts([
    snapshot.pf_deduction,
    snapshot.esi_deduction,
    snapshot.tds_deduction,
    snapshot.professional_tax,
    snapshot.other_deduction,
  ]);

  if (
    !allowanceTotal.equals(record.allowances) ||
    !deductionTotal.equals(
      record.configured_deductions
    )
  ) {

    throw new StudentError(
      409,
      "Salary breakdown requires reconciliation"
    );
  }

  const money = (
    value: string | null
  ) =>
    new Prisma.Decimal(
      value ?? "0"
    ).toFixed(2);

  // Retrieve actual payment history.

  const payments =
    await tx.$queryRaw<
      Record<string, unknown>[]
    >(
      Prisma.sql`

        SELECT

          id,

          payment_no,

          payment_date::text,

          amount::text,

          payment_mode

          ${employeeId
            ? Prisma.empty
            : Prisma.sql`
                ,
                transaction_reference,
                remarks
              `}

        FROM school_erp.salary_payments

        WHERE school_id = ${actor.schoolId}::uuid

        AND payroll_item_id = ${record.id}::uuid

        ORDER BY
          payment_date ASC,
          created_at ASC,
          id ASC

      `
    );

  return {

    ...formatPayslip(
      record,
      Boolean(employeeId)
    ),

    school,

    earnings_breakdown: [

      {
        name: "Basic Salary",
        amount: money(record.basic),
      },

      {
        name: "HRA",
        amount: money(snapshot.hra),
      },

      {
        name: "Transport Allowance",
        amount: money(
          snapshot.transport_allowance
        ),
      },

      {
        name: "Medical Allowance",
        amount: money(
          snapshot.medical_allowance
        ),
      },

      {
        name: "Other Allowance",
        amount: money(
          snapshot.other_allowance
        ),
      },

      {
        name: "Additional Earnings",
        amount: money(
          record.additional_earnings
        ),
      },
    ],

    deduction_breakdown: [

      {
        name: "PF",
        amount: money(
          snapshot.pf_deduction
        ),
      },

      {
        name: "ESI",
        amount: money(
          snapshot.esi_deduction
        ),
      },

      {
        name: "TDS",
        amount: money(
          snapshot.tds_deduction
        ),
      },

      {
        name: "Professional Tax",
        amount: money(
          snapshot.professional_tax
        ),
      },

      {
        name: "Other Deduction",
        amount: money(
          snapshot.other_deduction
        ),
      },

      {
        name: "Loss of Pay",
        amount: money(
          record.loss_of_pay
        ),
      },

      {
        name: "Additional Deductions",
        amount: money(
          record.additional_deductions
        ),
      },
    ],

    payments,

    generated_at:
      new Date().toISOString(),

    document_note:
      "Computer-generated salary statement",
  };
}

// ==========================================
// 3. GET PAYSLIP DETAILS
// ==========================================

export async function getPayslipById(
  actor: FinanceActor,
  payslipId: string
) {

  requireFinanceAccess(actor);

  return prisma.$transaction(

    (tx) =>
      buildPayslip(
        tx,
        actor,
        payslipId
      ),

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 4. GET OWN PAYSLIP DETAILS
// ==========================================

export async function getMyPayslipById(
  actor: FinanceActor,
  payslipId: string
) {

  return prisma.$transaction(

    async (tx) => {

      const employee =
        await resolveEmployee(
          tx,
          actor
        );

      return buildPayslip(

        tx,

        actor,

        payslipId,

        employee.id
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}