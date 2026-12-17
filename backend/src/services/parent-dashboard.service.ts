
import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import {
  resolveDashboardYear,
} from "./admin-dashboard.service";

import {
  getStudentDashboardData,
  getDashboardCommunication,
  STUDENT_DASHBOARD_FEATURES,
} from "./student-dashboard.service";

import {
  loadFeatureAccess,
  whenEnabled,
} from "../utils/feature-access";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  ParentDashboardQuery,
} from "../validations/parent/parent-dashboard.validation";
import { runBatched } from "../lib/sql-batch-replay";
import { PARENT_DASHBOARD_COLUMN_TYPES } from "./parent-dashboard.sql-types";

export interface DashboardParent {
  id: string;
  full_name: string;
  relationship: string | null;
}

export interface ParentDashboardChild {
  id: string;
  admission_no: string;
  full_name: string;
  photo_file_id: string | null;
  class_id: string | null;
  class_name: string | null;
  section_id: string | null;
  section_name: string | null;
  roll_no: string | null;
  is_primary: boolean;
}

// 1. Validate parent profile

async function requireParent(
  tx: Prisma.TransactionClient,
  actor: CommunicationActor
): Promise<DashboardParent> {

  if (!actor.roles.includes("parent")) {
    throw new StudentError(
      403,
      "Parent access required"
    );
  }

  const rows = await tx.$queryRaw<
    DashboardParent[]
  >(Prisma.sql`
    SELECT
      id,

      CONCAT_WS(
        ' ',
        first_name,
        last_name
      ) AS full_name,

      relationship

    FROM school_erp.parents_guardians

    WHERE school_id = ${actor.schoolId}::uuid
      AND user_id = ${actor.userId}::uuid
  `);

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Parent profile not found"
    );
  }

  return rows[0];
}

// 2. Retrieve authorized children

async function getLinkedChildren(
  tx: Prisma.TransactionClient,
  schoolId: string,
  guardianId: string,
  yearId: string | null
): Promise<ParentDashboardChild[]> {

  return tx.$queryRaw<
    ParentDashboardChild[]
  >(Prisma.sql`
    SELECT
      st.id,
      st.admission_no,

      CONCAT_WS(
        ' ',
        st.first_name,
        st.last_name
      ) AS full_name,

      st.photo_file_id,

      e.class_id,
      c.name AS class_name,

      e.section_id,
      sec.name AS section_name,

      e.roll_no,

      sg.is_primary

    FROM school_erp.student_guardians sg

    JOIN school_erp.students st
      ON st.school_id = sg.school_id
      AND st.id = sg.student_id
      AND st.status = 'active'

    LEFT JOIN school_erp.student_enrollments e
      ON e.school_id = st.school_id
      AND e.student_id = st.id
      AND e.academic_year_id = ${yearId}::uuid
      AND e.status = 'active'

    LEFT JOIN school_erp.classes c
      ON c.school_id = e.school_id
      AND c.id = e.class_id

    LEFT JOIN school_erp.sections sec
      ON sec.school_id = e.school_id
      AND sec.id = e.section_id
      AND sec.class_id = e.class_id

    WHERE sg.school_id = ${schoolId}::uuid
      AND sg.guardian_id = ${guardianId}::uuid

    ORDER BY full_name, st.id
  `);
}

// 3. Parent dashboard

export async function getParentDashboard(
  actor: CommunicationActor,
  filters: ParentDashboardQuery
) {

  // Module access; disabled sections return empty data
  const features = await loadFeatureAccess(
    actor.schoolId,
    STUDENT_DASHBOARD_FEATURES
  );

  // Parent V1.1: the queries below are unchanged, but they are run through
  // runBatched, which executes the independent ones together (a few
  // statements inside the transaction instead of twenty-two).
  return prisma.$transaction(realTx => runBatched(realTx, PARENT_DASHBOARD_COLUMN_TYPES, async (batchTx) => {
    const tx = batchTx as unknown as Prisma.TransactionClient;
    const schoolId = actor.schoolId;

    const parent = await requireParent(
      tx,
      actor
    );

    const year = await resolveDashboardYear(
      tx,
      schoolId,
      filters.academic_year_id
    );

    if (
      year &&
      (!year.is_current || year.status === "completed")
    ) {
      throw new StudentError(
        400,
        "Dashboard requires the current academic year"
      );
    }

    const yearId = year?.id ?? null;

    const schools = await tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      SELECT
        id,
        name,
        school_code,
        logo_url

      FROM school_erp.schools

      WHERE id = ${schoolId}::uuid
    `);

    const children = await getLinkedChildren(
      tx,
      schoolId,
      parent.id,
      yearId
    );

    // Validate explicitly selected child

    const selectedChild = filters.student_id

      ? children.find(
          child => child.id === filters.student_id
        )

      : children[0];

    if (filters.student_id && !selectedChild) {
      throw new StudentError(
        404,
        "Linked child not found"
      );
    }

    // Shared student data service

    const childDashboard = selectedChild

      ? await getStudentDashboardData(
          tx,
          actor,
          "parent",
          year,
          filters.recent_limit,
          features,
          selectedChild.id
        )

      : null;

    // Parent's personal communications

    const communication =
      await getDashboardCommunication(
        tx,
        actor,
        "parent",
        childDashboard?.student ?? null,
        childDashboard?.enrollment ?? null,
        yearId,
        filters.recent_limit,
        features
      );

    // Combined family fee summary

    const familyFinance = await whenEnabled(features.FEES, () => tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      WITH linked_children AS (
        SELECT DISTINCT st.id AS student_id

        FROM school_erp.student_guardians sg

        JOIN school_erp.students st
          ON st.school_id = sg.school_id
          AND st.id = sg.student_id
          AND st.status = 'active'

        WHERE sg.school_id = ${schoolId}::uuid
          AND sg.guardian_id = ${parent.id}::uuid
      ),

      allocations AS (
        SELECT
          pa.invoice_id,
          SUM(pa.amount) AS paid_amount

        FROM school_erp.payment_allocations pa

        JOIN school_erp.fee_payments fp
          ON fp.school_id = pa.school_id
          AND fp.id = pa.payment_id

        JOIN linked_children lc
          ON lc.student_id = fp.student_id

        WHERE pa.school_id = ${schoolId}::uuid
          AND fp.status = 'success'

        GROUP BY pa.invoice_id
      ),

      balances AS (
        SELECT
          i.student_id,
          i.total_amount,

          COALESCE(
            a.paid_amount,
            0
          ) AS paid_amount,

          GREATEST(
            i.total_amount -
              COALESCE(a.paid_amount, 0),
            0
          ) AS outstanding_amount

        FROM school_erp.student_invoices i

        JOIN linked_children lc
          ON lc.student_id = i.student_id

        LEFT JOIN allocations a
          ON a.invoice_id = i.id

        WHERE i.school_id = ${schoolId}::uuid
          AND i.academic_year_id = ${yearId}::uuid

          AND i.status NOT IN (
            'cancelled',
            'void',
            'draft'
          )
      )

      SELECT
        COALESCE(
          SUM(total_amount),
          0
        )::text AS total_billed,

        COALESCE(
          SUM(paid_amount),
          0
        )::text AS total_paid,

        COALESCE(
          SUM(outstanding_amount),
          0
        )::text AS total_outstanding,

        COUNT(*) FILTER (
          WHERE outstanding_amount > 0
        )::integer AS pending_invoices

      FROM balances
    `), [{ total_billed: "0", total_paid: "0", total_outstanding: "0", pending_invoices: 0 }]);

    return {
      school: schools[0] ?? null,

      parent,

      academic_year: year,

      setup_required:
        !year ||
        children.length === 0 ||
        Boolean(childDashboard?.setup_required),

      summary: {
        total_children: children.length,

        children_with_enrollment:
          children.filter(
            child => child.class_id !== null
          ).length,

        ...communication.summary,
      },

      children,

      selected_child_id:
        selectedChild?.id ?? null,

      child_dashboard: childDashboard,

      family_finance: familyFinance[0],

      communication,

      // Which modules are enabled; disabled sections above are empty
      feature_access: features,

      generated_at: new Date().toISOString(),
    };

  }), {
    isolationLevel: "RepeatableRead",
    // Remote database: allow time to get a pooled connection (Prisma's 2 s
    // default fails with P2028 when a new connection must be opened)
    maxWait: 10000,
    timeout: 30000,
  });
}
