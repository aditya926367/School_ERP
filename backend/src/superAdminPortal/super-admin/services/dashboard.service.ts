import { Prisma } from "@prisma/client";
import prisma from "../../../lib/prisma";
import {
  requireActiveSuperAdmin,
} from "./auth.service";
import type {
  SuperAdminActor,
} from "./auth.service";
// 8. Platform dashboard

export async function getSuperAdminDashboard(
  actor: SuperAdminActor
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const summaries = await tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      SELECT
        (
          SELECT COUNT(*)::integer
          FROM school_erp.organizations
        ) AS total_organizations,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.schools
        ) AS total_schools,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.schools
          WHERE status = 'active'
        ) AS active_schools,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.schools
          WHERE status = 'inactive'
        ) AS inactive_schools,

        (
          SELECT COUNT(*)::integer

          FROM school_erp.students st

          JOIN school_erp.schools s
            ON s.id = st.school_id

          WHERE st.status = 'active'
            AND s.status = 'active'
        ) AS total_students,

        (
          SELECT COUNT(*)::integer

          FROM school_erp.staff st

          JOIN school_erp.schools s
            ON s.id = st.school_id

          WHERE st.status = 'active'
            AND st.staff_type = 'teaching'
            AND s.status = 'active'
        ) AS total_teachers,

        (
          SELECT COUNT(*)::integer

          FROM school_erp.users u

          JOIN school_erp.schools s
            ON s.id = u.school_id

          WHERE u.status = 'active'
            AND s.status = 'active'
        ) AS total_users
    `);

        // Platform business statistics.
    // All billing totals are restricted to INR.
    const businessMetrics = await tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      WITH business_date AS (
        SELECT (
          CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata'
        )::date AS today
      ),
      successful_payments AS (
        SELECT
          p.school_id,
          p.invoice_id,
          SUM(p.amount) AS paid_amount
        FROM school_erp.subscription_payments p
        WHERE p.status = 'success'
        GROUP BY p.school_id, p.invoice_id
      ),
      eligible_renewals AS (
        SELECT sub.id
        FROM school_erp.school_subscriptions sub
        JOIN school_erp.schools s
          ON s.id = sub.school_id
        CROSS JOIN business_date d
        WHERE sub.status = 'active'
          AND s.status = 'active'
          AND sub.start_date <= d.today
          AND sub.end_date > d.today
          AND sub.end_date <= d.today + 30
          AND NOT EXISTS (
            SELECT 1
            FROM school_erp.school_subscriptions next_sub
            WHERE next_sub.school_id = sub.school_id
              AND next_sub.id <> sub.id
              AND next_sub.status IN ('pending', 'active')
              AND next_sub.end_date > sub.end_date
          )
          AND NOT EXISTS (
            SELECT 1
            FROM school_erp.subscription_renewals r
            JOIN school_erp.school_subscriptions renewed
              ON renewed.school_id = r.school_id
             AND renewed.id = r.new_subscription_id
            WHERE r.school_id = sub.school_id
              AND r.previous_subscription_id = sub.id
              AND renewed.status <> 'cancelled'
          )
      )
      SELECT
        (
          SELECT COUNT(*)::integer
          FROM school_erp.school_subscriptions
        ) AS total_subscriptions,
        (
          SELECT COUNT(*)::integer
          FROM school_erp.school_subscriptions sub
          CROSS JOIN business_date d
          WHERE sub.status = 'active'
            AND sub.start_date <= d.today
            AND sub.end_date > d.today
        ) AS active_subscriptions,
        (
          SELECT COUNT(*)::integer
          FROM school_erp.school_subscriptions sub
          CROSS JOIN business_date d
          WHERE sub.status IN ('active', 'expired')
            AND sub.end_date <= d.today
        ) AS expired_subscriptions,
        (
          SELECT COUNT(*)::integer
          FROM school_erp.school_subscriptions sub
          CROSS JOIN business_date d
          WHERE sub.status IN ('pending', 'active')
            AND sub.start_date > d.today
        ) AS upcoming_subscriptions,
        (
          SELECT COALESCE(SUM(p.amount), 0)::text
          FROM school_erp.subscription_payments p
          JOIN school_erp.subscription_invoices i
            ON i.school_id = p.school_id
           AND i.id = p.invoice_id
          WHERE p.status = 'success'
            AND i.currency = 'INR'
        ) AS total_collected,
        (
          SELECT COALESCE(
            SUM(
              GREATEST(
                i.total_amount -
                COALESCE(p.paid_amount, 0),
                0
              )
            ),
            0
          )::text
          FROM school_erp.subscription_invoices i
          LEFT JOIN successful_payments p
            ON p.school_id = i.school_id
           AND p.invoice_id = i.id
          WHERE i.status IN (
            'unpaid',
            'partially_paid',
            'overdue'
          )
          AND i.currency = 'INR'
        ) AS outstanding_amount,
        (
          SELECT COUNT(*)::integer
          FROM eligible_renewals
        ) AS upcoming_renewals,
        (
          SELECT COUNT(*)::integer
          FROM school_erp.support_tickets
          WHERE status IN ('open', 'in_progress')
        ) AS open_tickets
    `);
    // Upcoming subscription renewals.
    const upcomingRenewals = await tx.$queryRaw(
      Prisma.sql`
        WITH business_date AS (
          SELECT (
            CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata'
          )::date AS today
        )
        SELECT
          sub.id,
          sub.school_id,
          s.name AS school_name,
          sub.plan_id,
          plan.name AS plan_name,
          plan.code AS plan_code,
          sub.billing_cycle,
          sub.pricing_model,
          sub.billable_student_count,
          sub.agreed_unit_price::text AS unit_price,
          sub.currency,
          TO_CHAR(
            sub.start_date,
            'YYYY-MM-DD'
          ) AS start_date,
          TO_CHAR(
            sub.end_date,
            'YYYY-MM-DD'
          ) AS end_date,
          'expiring_soon' AS status,
          (
            SELECT SUM(i.total_amount)::text
            FROM school_erp.subscription_invoices i
            WHERE i.school_id = sub.school_id
              AND i.subscription_id = sub.id
              AND i.currency = sub.currency
              AND i.status <> 'cancelled'
          ) AS invoiced_amount
        FROM school_erp.school_subscriptions sub
        JOIN school_erp.schools s
          ON s.id = sub.school_id
        JOIN school_erp.subscription_plans plan
          ON plan.id = sub.plan_id
        CROSS JOIN business_date d
        WHERE sub.status = 'active'
          AND s.status = 'active'
          AND sub.start_date <= d.today
          AND sub.end_date > d.today
          AND sub.end_date <= d.today + 30
          AND NOT EXISTS (
            SELECT 1
            FROM school_erp.school_subscriptions next_sub
            WHERE next_sub.school_id = sub.school_id
              AND next_sub.id <> sub.id
              AND next_sub.status IN ('pending', 'active')
              AND next_sub.end_date > sub.end_date
          )
          AND NOT EXISTS (
            SELECT 1
            FROM school_erp.subscription_renewals r
            JOIN school_erp.school_subscriptions renewed
              ON renewed.school_id = r.school_id
             AND renewed.id = r.new_subscription_id
            WHERE r.school_id = sub.school_id
              AND r.previous_subscription_id = sub.id
              AND renewed.status <> 'cancelled'
          )
        ORDER BY sub.end_date ASC, sub.id
        LIMIT 5
      `
    );
    const recentSchools = await tx.$queryRaw(
      Prisma.sql`
        SELECT
          s.id,
          s.school_code,
          s.name,
          s.status,
          s.created_at,
          o.name AS organization_name

        FROM school_erp.schools s

        LEFT JOIN school_erp.organizations o
          ON o.id = s.organization_id

        ORDER BY s.created_at DESC, s.id

        LIMIT 10
      `
    );

    const schoolGrowth = await tx.$queryRaw(
      Prisma.sql`
        WITH months AS (
          SELECT GENERATE_SERIES(
            DATE_TRUNC(
              'month',
              CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata'
            ) - INTERVAL '5 months',

            DATE_TRUNC(
              'month',
              CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata'
            ),

            INTERVAL '1 month'
          )::date AS month_start
        ),

        growth AS (
          SELECT
            DATE_TRUNC(
              'month',
              created_at AT TIME ZONE 'Asia/Kolkata'
            )::date AS month_start,

            COUNT(*)::integer AS new_schools

          FROM school_erp.schools

          GROUP BY 1
        )

        SELECT
          TO_CHAR(
            m.month_start,
            'YYYY-MM'
          ) AS month,

          COALESCE(
            g.new_schools,
            0
          ) AS new_schools

        FROM months m

        LEFT JOIN growth g
          ON g.month_start = m.month_start

        ORDER BY m.month_start
      `
    );

    const recentActivity = await tx.$queryRaw(
      Prisma.sql`
        SELECT
          a.id,
          a.action,
          a.module,
          a.description,
          a.created_at,

          sa.full_name AS actor_name,

          s.name AS school_name

        FROM school_erp.super_admin_audit_logs a

        JOIN school_erp.super_admins sa
          ON sa.id = a.super_admin_id

        LEFT JOIN school_erp.schools s
          ON s.id = a.school_id

        ORDER BY a.created_at DESC, a.id

        LIMIT 10
      `
    );

    return {
      administrator: {
        id: actor.id,
        full_name: actor.full_name,
        username: actor.username,
        role: "super_admin",
      },

      summary: {
        ...summaries[0],
        ...businessMetrics[0],
      },
      upcoming_renewals: upcomingRenewals,
      billing_currency: "INR",

      recent_schools: recentSchools,

      charts: {
        school_growth: schoolGrowth,
      },

      recent_activity: recentActivity,

      generated_at: new Date().toISOString(),
    };

  }, {
    isolationLevel: "RepeatableRead",
    timeout: 30000,
  });
}
