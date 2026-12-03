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

      summary: summaries[0],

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
