import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  CreateSalaryStructureInput,
  SalaryStructureQueryInput,
} from "../validations/accountant/salary-structure.validation";

// ==========================================
// RECORD TYPES
// ==========================================

interface SalaryRecord {

  id: string;
  school_id: string;
  staff_id: string;
  effective_from: Date;

  basic_salary: Prisma.Decimal;

  hra: Prisma.Decimal;

  transport_allowance: Prisma.Decimal;

  medical_allowance: Prisma.Decimal;

  other_allowance: Prisma.Decimal;

  pf_deduction: Prisma.Decimal;

  esi_deduction: Prisma.Decimal;

  tds_deduction: Prisma.Decimal;

  professional_tax: Prisma.Decimal;

  other_deduction: Prisma.Decimal;

  gross_salary: Prisma.Decimal;

  total_deductions: Prisma.Decimal;

  net_salary: Prisma.Decimal;

  remarks: string | null;

  created_by_user_id: string;

  created_at: Date;

  staff_code?: string;

  staff_name?: string;

  staff_type?: string;

  designation?: string | null;
}

const moneyFields = [

  "basic_salary",

  "hra",

  "transport_allowance",

  "medical_allowance",

  "other_allowance",

  "pf_deduction",

  "esi_deduction",

  "tds_deduction",

  "professional_tax",

  "other_deduction",

  "gross_salary",

  "total_deductions",

  "net_salary",

] as const;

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
      "Only admins can configure salary structures"
    );
  }
}

// ==========================================
// SCHOOL DATE
// ==========================================

function todayDate(): string {

  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const get = (type: string) =>
    parts.find(
      (part) => part.type === type
    )?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

// ==========================================
// FORMAT SALARY RESPONSE
// ==========================================

function formatSalary(
  record: SalaryRecord
) {

  const amounts = Object.fromEntries(

    moneyFields.map(
      (field) => [
        field,
        record[field].toFixed(2),
      ]
    )
  );

  return {
    ...record,
    ...amounts,
  };
}

// ==========================================
// CALCULATE SALARY AMOUNTS
// ==========================================

function calculateSalary(
  data: CreateSalaryStructureInput
) {

  const basic =
    new Prisma.Decimal(data.basic_salary);

  const gross = basic
    .plus(data.hra)
    .plus(data.transport_allowance)
    .plus(data.medical_allowance)
    .plus(data.other_allowance);

  const deductions =
    new Prisma.Decimal(data.pf_deduction)
      .plus(data.esi_deduction)
      .plus(data.tds_deduction)
      .plus(data.professional_tax)
      .plus(data.other_deduction);

  const net = gross.minus(deductions);

  if (basic.lessThanOrEqualTo(0)) {

    throw new StudentError(
      400,
      "Basic salary must be greater than zero"
    );
  }

  if (net.lessThan(0)) {

    throw new StudentError(
      400,
      "Deductions cannot exceed gross salary"
    );
  }

  return {
    gross,
    deductions,
    net,
  };
}

// ==========================================
// 1. CREATE SALARY STRUCTURE / REVISION
// ==========================================

export async function createSalaryStructure(
  actor: FinanceActor,
  data: CreateSalaryStructureInput
) {

  requireAdmin(actor);

  calculateSalary(data);

  return prisma.$transaction(

    async (tx) => {

      // Lock the staff record during revision.

      const staff = await tx.$queryRaw<
        {
          id: string;
          status: string;
          joining_date: Date | null;
        }[]
      >(
        Prisma.sql`

          SELECT
            id,
            status,
            joining_date

          FROM school_erp.staff

          WHERE
            school_id = ${actor.schoolId}::uuid

            AND id = ${data.staff_id}::uuid

          FOR UPDATE

        `
      );

      if (!staff[0]) {

        throw new StudentError(
          404,
          "Staff member not found"
        );
      }

      if (staff[0].status !== "active") {

        throw new StudentError(
          409,
          "Salary can only be configured for active staff"
        );
      }

      const joiningDate = staff[0].joining_date
        ?.toISOString()
        .slice(0, 10);

      if (
        joiningDate &&
        data.effective_from < joiningDate
      ) {

        throw new StudentError(
          400,
          "Salary effective date cannot precede joining date"
        );
      }

      // Retrieve latest salary revision.

      const latest = await tx.$queryRaw<
        {
          effective_from: Date;
        }[]
      >(
        Prisma.sql`

          SELECT effective_from

          FROM school_erp.salary_structures

          WHERE
            school_id = ${actor.schoolId}::uuid

            AND staff_id = ${data.staff_id}::uuid

          ORDER BY effective_from DESC

          LIMIT 1

        `
      );

      if (latest[0]) {

        const latestDate =
          latest[0].effective_from
            .toISOString()
            .slice(0, 10);

        if (data.effective_from <= latestDate) {

          throw new StudentError(
            409,
            "New salary revision must have a later effective date"
          );
        }

        if (data.effective_from < todayDate()) {

          throw new StudentError(
            400,
            "Backdated salary revisions are not allowed"
          );
        }
      }

      const records =
        await tx.$queryRaw<SalaryRecord[]>(
          Prisma.sql`

            INSERT INTO school_erp.salary_structures (

              school_id,

              staff_id,

              effective_from,

              basic_salary,

              hra,

              transport_allowance,

              medical_allowance,

              other_allowance,

              pf_deduction,

              esi_deduction,

              tds_deduction,

              professional_tax,

              other_deduction,

              remarks,

              created_by_user_id
            )

            VALUES (

              ${actor.schoolId}::uuid,

              ${data.staff_id}::uuid,

              ${data.effective_from}::date,

              ${data.basic_salary}::numeric,

              ${data.hra}::numeric,

              ${data.transport_allowance}::numeric,

              ${data.medical_allowance}::numeric,

              ${data.other_allowance}::numeric,

              ${data.pf_deduction}::numeric,

              ${data.esi_deduction}::numeric,

              ${data.tds_deduction}::numeric,

              ${data.professional_tax}::numeric,

              ${data.other_deduction}::numeric,

              ${data.remarks ?? null},

              ${actor.userId}::uuid
            )

            ON CONFLICT (
              school_id,
              staff_id,
              effective_from
            )

            DO NOTHING

            RETURNING *

          `
        );

      if (!records[0]) {

        throw new StudentError(
          409,
          "Salary revision already exists"
        );
      }

      return formatSalary(records[0]);
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 2. GET SALARY STRUCTURES
// ==========================================

export async function getSalaryStructures(
  actor: FinanceActor,
  filters: SalaryStructureQueryInput
) {

  requireFinanceAccess(actor);

  const asOfDate =
    filters.as_of_date ?? todayDate();

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      ss.school_id = ${actor.schoolId}::uuid
    `,

    Prisma.sql`
      ss.effective_from <= ${asOfDate}::date
    `,
  ];

  if (filters.staff_id) {

    conditions.push(
      Prisma.sql`
        ss.staff_id = ${filters.staff_id}::uuid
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

  const baseQuery = Prisma.sql`

    WITH effective_salaries AS (

      SELECT DISTINCT ON (ss.staff_id)

        ss.*,

        s.staff_code,

        CONCAT_WS(
          ' ',
          s.first_name,
          s.last_name
        ) AS staff_name,

        s.staff_type,

        s.designation

      FROM school_erp.salary_structures ss

      INNER JOIN school_erp.staff s

        ON s.school_id = ss.school_id

        AND s.id = ss.staff_id

      WHERE
        ${Prisma.join(conditions, " AND ")}

      ORDER BY
        ss.staff_id,
        ss.effective_from DESC
    )

  `;

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(

    async (tx) => {

      const records =
        await tx.$queryRaw<SalaryRecord[]>(
          Prisma.sql`

            ${baseQuery}

            SELECT *

            FROM effective_salaries

            ORDER BY
              staff_name ASC,
              staff_id ASC

            LIMIT ${filters.limit}

            OFFSET ${offset}

          `
        );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          total_gross: string;
          total_deductions: string;
          total_net: string;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COALESCE(
              SUM(gross_salary), 0
            )::text AS total_gross,

            COALESCE(
              SUM(total_deductions), 0
            )::text AS total_deductions,

            COALESCE(
              SUM(net_salary), 0
            )::text AS total_net

          FROM effective_salaries

        `
      );

      const summary = summaries[0]!;

      return {

        as_of_date: asOfDate,

        summary,

        salaries: records.map(formatSalary),

        pagination: {

          page: filters.page,

          limit: filters.limit,

          total: summary.total,

          totalPages: Math.ceil(
            summary.total / filters.limit
          ),
        },
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 3. GET SALARY STRUCTURE BY ID
// ==========================================

export async function getSalaryStructureById(
  actor: FinanceActor,
  salaryId: string
) {

  requireFinanceAccess(actor);

  const records =
    await prisma.$queryRaw<SalaryRecord[]>(
      Prisma.sql`

        SELECT *

        FROM school_erp.salary_structures

        WHERE
          school_id = ${actor.schoolId}::uuid

          AND id = ${salaryId}::uuid

      `
    );

  if (!records[0]) {

    throw new StudentError(
      404,
      "Salary structure not found"
    );
  }

  return formatSalary(records[0]);
}

// ==========================================
// 4. GET EFFECTIVE STAFF SALARY
// ==========================================

export async function getEffectiveSalary(
  actor: FinanceActor,
  staffId: string,
  asOfDate = todayDate()
) {

  requireFinanceAccess(actor);

  const records =
    await prisma.$queryRaw<SalaryRecord[]>(
      Prisma.sql`

        SELECT *

        FROM school_erp.salary_structures

        WHERE

          school_id = ${actor.schoolId}::uuid

          AND staff_id = ${staffId}::uuid

          AND effective_from <= ${asOfDate}::date

        ORDER BY effective_from DESC

        LIMIT 1

      `
    );

  if (!records[0]) {

    throw new StudentError(
      404,
      "No salary structure effective on the selected date"
    );
  }

  return {

    as_of_date: asOfDate,

    salary: formatSalary(records[0]),
  };
}

// ==========================================
// 5. GET STAFF SALARY HISTORY
// ==========================================

export async function getSalaryHistory(
  actor: FinanceActor,
  staffId: string
) {

  requireFinanceAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const staff = await tx.staff.findFirst({
        where: {

          school_id: actor.schoolId,

          id: staffId,
        },

        select: {

          id: true,

          staff_code: true,

          first_name: true,

          last_name: true,

          designation: true,

          staff_type: true,
        },
      });

      if (!staff) {

        throw new StudentError(
          404,
          "Staff member not found"
        );
      }

      const records =
        await tx.$queryRaw<SalaryRecord[]>(
          Prisma.sql`

            SELECT *

            FROM school_erp.salary_structures

            WHERE

              school_id = ${actor.schoolId}::uuid

              AND staff_id = ${staffId}::uuid

            ORDER BY effective_from DESC

          `
        );

      const today = todayDate();

      return {

        staff,

        total_revisions: records.length,

        history: records.map(
          (record) => ({

            ...formatSalary(record),

            is_scheduled:
              record.effective_from
                .toISOString()
                .slice(0, 10) > today,
          })
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}