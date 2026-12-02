
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import {
  requireActiveSuperAdmin,
} from "./super-admin-auth.service";

import type {
  SuperAdminActor,
} from "./super-admin-auth.service";

import type {
  CreateOrganizationInput,
  CreateSchoolInput,
  UpdateSchoolInput,
  SchoolQueryInput,
  PlatformListQueryInput,
} from "../validations/super-admin.validation";

interface SchoolRecord {
  id: string;
  organization_id: string | null;
  school_code: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: string;
  created_at: Date;
}

async function createPlatformAudit(
  tx: Prisma.TransactionClient,
  actor: SuperAdminActor,
  data: {
    school_id?: string;
    action: string;
    module: string;
    description: string;
  }
) {
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO school_erp.super_admin_audit_logs (
      super_admin_id,
      school_id,
      action,
      module,
      description
    )

    VALUES (
      ${actor.id}::uuid,
      ${data.school_id ?? null}::uuid,
      ${data.action},
      ${data.module},
      ${data.description}
    )
  `);
}

async function requireSchool(
  tx: Prisma.TransactionClient,
  schoolId: string,
  lock = false
): Promise<SchoolRecord> {

  const rows = await tx.$queryRaw<
    SchoolRecord[]
  >(Prisma.sql`
    SELECT
      id,
      organization_id,
      school_code,
      name,
      email,
      phone,
      address,
      status,
      created_at

    FROM school_erp.schools

    WHERE id = ${schoolId}::uuid

    ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}
  `);

  if (!rows[0]) {
    throw new StudentError(404, "School not found");
  }

  return rows[0];
}

// 1. Create organization

export async function createOrganization(
  actor: SuperAdminActor,
  data: CreateOrganizationInput
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const rows = await tx.$queryRaw<
      Record<string, unknown>[]
    >(Prisma.sql`
      INSERT INTO school_erp.organizations (
        organization_code,
        name,
        status
      )

      VALUES (
        ${data.organization_code},
        ${data.name},
        'active'
      )

      ON CONFLICT DO NOTHING

      RETURNING id, organization_code, name, status
    `);

    if (!rows[0]) {
      throw new StudentError(
        409,
        "Organization code already exists"
      );
    }

    await createPlatformAudit(tx, actor, {
      action: "CREATE",
      module: "organizations",
      description: `Created organization ${data.organization_code}`,
    });

    return rows[0];

  }, {
    isolationLevel: "Serializable",
  });
}

// 2. Get organizations

export async function getOrganizations(
  actor: SuperAdminActor,
  filters: PlatformListQueryInput
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const records = await tx.$queryRaw(Prisma.sql`
      SELECT
        o.id,
        o.organization_code,
        o.name,
        o.status,
        o.created_at,

        COUNT(s.id)::integer AS total_schools,

        COUNT(s.id) FILTER (
          WHERE s.status = 'active'
        )::integer AS active_schools

      FROM school_erp.organizations o

      LEFT JOIN school_erp.schools s
        ON s.organization_id = o.id

      GROUP BY
        o.id,
        o.organization_code,
        o.name,
        o.status,
        o.created_at

      ORDER BY o.created_at DESC, o.id

      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      SELECT COUNT(*)::integer AS total

      FROM school_erp.organizations
    `);

    const total = counts[0]?.total ?? 0;

    return {
      records,

      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };

  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 3. Create school with initial admin

export async function createSchool(
  actor: SuperAdminActor,
  data: CreateSchoolInput
) {

  const passwordHash = await bcrypt.hash(
    data.admin.password,
    12
  );

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    // Validate organization

    const organizations = await tx.$queryRaw<
      { id: string }[]
    >(Prisma.sql`
      SELECT id

      FROM school_erp.organizations

      WHERE id = ${data.organization_id}::uuid
        AND status = 'active'

      FOR SHARE
    `);

    if (!organizations[0]) {
      throw new StudentError(
        404,
        "Active organization not found"
      );
    }

    // Create school

    const schools = await tx.$queryRaw<
      SchoolRecord[]
    >(Prisma.sql`
      INSERT INTO school_erp.schools (
        organization_id,
        school_code,
        name,
        email,
        phone,
        address,
        status
      )

      VALUES (
        ${data.organization_id}::uuid,
        ${data.school_code},
        ${data.name},
        ${data.email ?? null},
        ${data.phone ?? null},
        ${data.address ?? null},
        'active'
      )

      ON CONFLICT DO NOTHING

      RETURNING
        id,
        organization_id,
        school_code,
        name,
        email,
        phone,
        address,
        status,
        created_at
    `);

    const school = schools[0];

    if (!school) {
      throw new StudentError(
        409,
        "School code already exists"
      );
    }

    // Initialize default school roles

    const roles = await tx.$queryRaw<
      {
        id: string;
        role_code: string;
      }[]
    >(Prisma.sql`
      INSERT INTO school_erp.roles (
        school_id,
        role_code,
        role_name,
        is_system_role
      )

      VALUES
        (
          ${school.id}::uuid,
          'admin',
          'Administrator',
          true
        ),
        (
          ${school.id}::uuid,
          'teacher',
          'Teacher',
          true
        ),
        (
          ${school.id}::uuid,
          'student',
          'Student',
          true
        ),
        (
          ${school.id}::uuid,
          'parent',
          'Parent',
          true
        ),
        (
          ${school.id}::uuid,
          'accountant',
          'Accountant',
          true
        ),
        (
          ${school.id}::uuid,
          'librarian',
          'Librarian',
          true
        )

      RETURNING id, role_code
    `);

    const adminRole = roles.find(
      role => role.role_code === "admin"
    );

    if (!adminRole) {
      throw new StudentError(
        500,
        "School admin role could not be created"
      );
    }

    // Create main campus

    const campuses = await tx.$queryRaw<
      { id: string; name: string }[]
    >(Prisma.sql`
      INSERT INTO school_erp.campuses (
        school_id,
        campus_code,
        name,
        address,
        is_main
      )

      VALUES (
        ${school.id}::uuid,
        'MAIN',
        'Main Campus',
        ${data.address ?? null},
        true
      )

      RETURNING id, name
    `);

    const campus = campuses[0]!;

    // Create first administrator

    const users = await tx.$queryRaw<
      {
        id: string;
        full_name: string;
        username: string;
        email: string;
      }[]
    >(Prisma.sql`
      INSERT INTO school_erp.users (
        school_id,
        username,
        email,
        full_name,
        password_hash,
        status,
        password_changed_at
      )

      VALUES (
        ${school.id}::uuid,
        ${data.admin.username},
        ${data.admin.email},
        ${data.admin.full_name},
        ${passwordHash},
        'active',
        CURRENT_TIMESTAMP
      )

      RETURNING
        id,
        full_name,
        username,
        email
    `);

    const admin = users[0]!;

    // Assign admin role

    await tx.$executeRaw(Prisma.sql`
      INSERT INTO school_erp.user_roles (
        school_id,
        user_id,
        role_id
      )

      VALUES (
        ${school.id}::uuid,
        ${admin.id}::uuid,
        ${adminRole.id}::uuid
      )
    `);

    // Initialize system settings

    await tx.$executeRaw(Prisma.sql`
      INSERT INTO school_erp.system_settings (
        school_id
      )

      VALUES (
        ${school.id}::uuid
      )

      ON CONFLICT (school_id) DO NOTHING
    `);

    // Initialize document categories

    await tx.$executeRaw(Prisma.sql`
      INSERT INTO school_erp.file_categories (
        school_id,
        code,
        name
      )

      VALUES (
        ${school.id}::uuid,
        'NOTICE_DOCUMENT',
        'Notice Documents'
      )

      ON CONFLICT DO NOTHING
    `);

    // Audit school creation

    await createPlatformAudit(tx, actor, {
      school_id: school.id,
      action: "CREATE",
      module: "schools",
      description: `Created school ${school.school_code} and initial administrator`,
    });

    return {
      school,
      administrator: admin,
      main_campus: campus,
      roles_initialized: roles.length,

      setup_required: true,

      next_setup: [
        "Create academic year",
        "Configure classes and sections",
        "Configure subjects",
        "Add teachers and students",
        "Configure fees and library policies",
      ],
    };

  }, {
    isolationLevel: "Serializable",
    timeout: 30000,
  });
}

// 4. Get all schools

export async function getSchools(
  actor: SuperAdminActor,
  filters: SchoolQueryInput
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const conditions: Prisma.Sql[] = [
      Prisma.sql`true`,
    ];

    if (filters.organization_id) {
      conditions.push(Prisma.sql`
        s.organization_id =
          ${filters.organization_id}::uuid
      `);
    }

    if (filters.status) {
      conditions.push(Prisma.sql`
        s.status = ${filters.status}
      `);
    }

    if (filters.search) {
      const search = `%${filters.search}%`;

      conditions.push(Prisma.sql`
        (
          s.name ILIKE ${search}
          OR s.school_code ILIKE ${search}
          OR o.name ILIKE ${search}
        )
      `);
    }

    const where = Prisma.join(
      conditions,
      " AND "
    );

    const records = await tx.$queryRaw(Prisma.sql`
      SELECT
        s.id,
        s.organization_id,
        s.school_code,
        s.name,
        s.email,
        s.phone,
        s.address,
        s.status,
        s.created_at,

        o.name AS organization_name,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.students st
          WHERE st.school_id = s.id
            AND st.status = 'active'
        ) AS total_students,

        (
          SELECT COUNT(*)::integer
          FROM school_erp.staff st
          WHERE st.school_id = s.id
            AND st.status = 'active'
            AND st.staff_type = 'teaching'
        ) AS total_teachers

      FROM school_erp.schools s

      LEFT JOIN school_erp.organizations o
        ON o.id = s.organization_id

      WHERE ${where}

      ORDER BY s.created_at DESC, s.id

      LIMIT ${filters.limit}
      OFFSET ${(filters.page - 1) * filters.limit}
    `);

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      SELECT COUNT(*)::integer AS total

      FROM school_erp.schools s

      LEFT JOIN school_erp.organizations o
        ON o.id = s.organization_id

      WHERE ${where}
    `);

    const total = counts[0]?.total ?? 0;

    return {
      records,

      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };

  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 5. Get individual school

export async function getSchoolById(
  actor: SuperAdminActor,
  schoolId: string
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const school = await requireSchool(
      tx,
      schoolId
    );

    const administrators = await tx.$queryRaw(
      Prisma.sql`
        SELECT DISTINCT
          u.id,
          u.username,
          u.full_name,
          u.email,
          u.status

        FROM school_erp.users u

        JOIN school_erp.user_roles ur
          ON ur.school_id = u.school_id
          AND ur.user_id = u.id

        JOIN school_erp.roles r
          ON r.school_id = ur.school_id
          AND r.id = ur.role_id

        WHERE u.school_id = ${schoolId}::uuid
          AND r.role_code = 'admin'

        ORDER BY u.full_name
      `
    );

    const campuses = await tx.$queryRaw(
      Prisma.sql`
        SELECT
          id,
          campus_code,
          name,
          address,
          is_main

        FROM school_erp.campuses

        WHERE school_id = ${schoolId}::uuid

        ORDER BY is_main DESC, name
      `
    );

    const academicYears = await tx.$queryRaw(
      Prisma.sql`
        SELECT
          id,
          name,
          start_date,
          end_date,
          is_current,
          status

        FROM school_erp.academic_years

        WHERE school_id = ${schoolId}::uuid

        ORDER BY start_date DESC
      `
    );

    return {
      school,
      administrators,
      campuses,
      academic_years: academicYears,
    };

  }, {
    isolationLevel: "RepeatableRead",
  });
}

// 6. Update school profile

export async function updateSchool(
  actor: SuperAdminActor,
  schoolId: string,
  data: UpdateSchoolInput
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const school = await requireSchool(
      tx,
      schoolId,
      true
    );

    await tx.$executeRaw(Prisma.sql`
      UPDATE school_erp.schools

      SET
        name = ${data.name ?? school.name},

        email = ${
          data.email !== undefined
            ? data.email
            : school.email
        },

        phone = ${
          data.phone !== undefined
            ? data.phone
            : school.phone
        },

        address = ${
          data.address !== undefined
            ? data.address
            : school.address
        },

        updated_at = CURRENT_TIMESTAMP

      WHERE id = ${schoolId}::uuid
    `);

    await createPlatformAudit(tx, actor, {
      school_id: schoolId,
      action: "UPDATE",
      module: "schools",
      description: `Updated school ${school.school_code}`,
    });

    return requireSchool(tx, schoolId);

  }, {
    isolationLevel: "Serializable",
  });
}

// 7. Activate or deactivate school

export async function updateSchoolStatus(
  actor: SuperAdminActor,
  schoolId: string,
  status: "active" | "inactive"
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const school = await requireSchool(
      tx,
      schoolId,
      true
    );

    if (school.status === status) {
      return {
        changed: false,
        school,
      };
    }

    if (status === "active") {
      const admins = await tx.$queryRaw<
        { total: number }[]
      >(Prisma.sql`
        SELECT COUNT(DISTINCT u.id)::integer
          AS total

        FROM school_erp.users u

        JOIN school_erp.user_roles ur
          ON ur.school_id = u.school_id
          AND ur.user_id = u.id

        JOIN school_erp.roles r
          ON r.school_id = ur.school_id
          AND r.id = ur.role_id

        WHERE u.school_id = ${schoolId}::uuid
          AND u.status = 'active'
          AND r.role_code = 'admin'
      `);

      if (!admins[0]?.total) {
        throw new StudentError(
          409,
          "School requires an active administrator"
        );
      }
    }

    await tx.$executeRaw(Prisma.sql`
      UPDATE school_erp.schools

      SET
        status = ${status},
        updated_at = CURRENT_TIMESTAMP

      WHERE id = ${schoolId}::uuid
    `);

    let revokedSessions = 0;

    if (status === "inactive") {
      revokedSessions = await tx.$executeRaw(
        Prisma.sql`
          UPDATE school_erp.user_sessions

          SET revoked_at = CURRENT_TIMESTAMP

          WHERE school_id = ${schoolId}::uuid
            AND revoked_at IS NULL
        `
      );
    }

    await createPlatformAudit(tx, actor, {
      school_id: schoolId,

      action:
        status === "active"
          ? "ACTIVATE"
          : "DEACTIVATE",

      module: "schools",

      description:
        `School ${school.school_code} status changed to ${status}`,
    });

    return {
      changed: true,
      school: await requireSchool(tx, schoolId),
      revoked_sessions: revokedSessions,
    };

  }, {
    isolationLevel: "Serializable",
  });
}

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

// 9. Get platform audit logs

export async function getPlatformAuditLogs(
  actor: SuperAdminActor,
  filters: PlatformListQueryInput
) {

  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

    const records = await tx.$queryRaw(
      Prisma.sql`
        SELECT
          a.id,
          a.action,
          a.module,
          a.description,
          a.school_id,
          a.created_at,

          sa.full_name AS actor_name,

          s.name AS school_name

        FROM school_erp.super_admin_audit_logs a

        JOIN school_erp.super_admins sa
          ON sa.id = a.super_admin_id

        LEFT JOIN school_erp.schools s
          ON s.id = a.school_id

        ORDER BY a.created_at DESC, a.id

        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<
      { total: number }[]
    >(Prisma.sql`
      SELECT COUNT(*)::integer AS total

      FROM school_erp.super_admin_audit_logs
    `);

    const total = counts[0]?.total ?? 0;

    return {
      records,

      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };

  }, {
    isolationLevel: "RepeatableRead",
  });
}
