
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import prisma from "../../../lib/prisma";
import { StudentError } from "../../../services/student.service";
import {
  requireActiveSuperAdmin,
} from "./auth.service";
import type {
  SuperAdminActor,
} from "./auth.service";
import type {
  CreateSchoolInput,
  UpdateSchoolInput,
  SchoolQueryInput,
} from "../validations/super-admin.validation";
import {
  createPlatformAudit,
} from "../utils/platform-audit";
interface SchoolRecord {
  id: string;
  organization_id: string | null;
  school_code: string;
  name: string;
  legal_name: string | null;
  school_type_id: string | null;
  education_board_id: string | null;
  affiliation_number: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string;
  timezone: string;
  currency: string;
  status: string;
  created_at: Date;
  updated_at: Date;
}

async function validateSchoolMasterValue(
  tx: Prisma.TransactionClient,
  id: string,
  categoryCode: "SCHOOL_TYPE" | "EDUCATION_BOARD"
) {
  const records = await tx.$queryRaw<
    { id: string }[]
  >(Prisma.sql`
    SELECT v.id
    FROM school_erp.master_values v
    JOIN school_erp.master_categories c
      ON c.id = v.category_id
    WHERE v.id = ${id}::uuid
      AND v.is_active = true
      AND c.is_active = true
      AND c.code = ${categoryCode}
    FOR SHARE OF v, c
  `);
  if (!records[0]) {
    throw new StudentError(
      400,
      `Invalid or inactive ${categoryCode} value`
    );
  }
}
async function validateActiveOrganization(
  tx: Prisma.TransactionClient,
  organizationId: string | null
) {
  if (!organizationId) {
    throw new StudentError(
      409,
      "School requires an active organization"
    );
  }
  const records = await tx.$queryRaw<
    { id: string }[]
  >(Prisma.sql`
    SELECT id
    FROM school_erp.organizations
    WHERE id = ${organizationId}::uuid
      AND status = 'active'
    FOR SHARE
  `);
  if (!records[0]) {
    throw new StudentError(
      409,
      "Parent organization is inactive or unavailable"
    );
  }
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
      legal_name,
      school_type_id,
      education_board_id,
      affiliation_number,
      contact_person,
      email,
      phone,
      website,
      address,
      city,
      state,
      postal_code,
      country,
      timezone,
      currency,
      status,
      created_at,
      updated_at
    FROM school_erp.schools
    WHERE id = ${schoolId}::uuid
    ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}
  `);
  if (!rows[0]) {
    throw new StudentError(404, "School not found");
  }
  return rows[0];
}// 3. Create school with initial admin


function isRetryableSchoolTransactionError(
  error: unknown
): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as {
    code?: unknown;
    meta?: {
      code?: unknown;
      driverAdapterError?: {
        cause?: {
          originalCode?: unknown;
          kind?: unknown;
        };
      };
    };
    cause?: {
      originalCode?: unknown;
      kind?: unknown;
    };
  };
  if (err.code === "P2034") {
    return true;
  }
  const codes = [
    err.code,
    err.meta?.code,
    err.meta?.driverAdapterError?.cause?.originalCode,
    err.cause?.originalCode,
  ];
  if (
    codes.some(code =>
      code === "40001" || code === "40P01"
    )
  ) {
    return true;
  }
  return (
    err.meta?.driverAdapterError?.cause?.kind ===
      "TransactionWriteConflict" ||
    err.cause?.kind === "TransactionWriteConflict"
  );
}
async function retrySchoolTransaction<T>(
  operation: () => Promise<T>
): Promise<T> {
  const maxAttempts = 3;
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (
        attempt >= maxAttempts ||
        !isRetryableSchoolTransactionError(error)
      ) {
        throw error;
      }
      const delay =
        100 * Math.pow(2, attempt - 1) +
        Math.floor(Math.random() * 100);
      await new Promise(resolve =>
        setTimeout(resolve, delay)
      );
    }
  }
}
export async function createSchool(
  actor: SuperAdminActor,
  data: CreateSchoolInput
) {

  const passwordHash = await bcrypt.hash(
    data.admin.password,
    12
  );

  return retrySchoolTransaction(() => prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);

        await validateActiveOrganization(
      tx,
      data.organization_id
    );
    await validateSchoolMasterValue(
      tx,
      data.school_type_id,
      "SCHOOL_TYPE"
    );
    await validateSchoolMasterValue(
      tx,
      data.education_board_id,
      "EDUCATION_BOARD"
    );
    const sequence = await tx.$queryRaw<
  { next_code: number }[]
>(Prisma.sql`
  SELECT nextval(
    'school_erp.school_code_seq'
  )::integer AS next_code
`);

const nextCode = sequence[0]?.next_code;

if (!nextCode || nextCode > 999) {
  throw new StudentError(
    409,
    "School code limit reached"
  );
}

const schoolCode =
  `SC${String(nextCode).padStart(3, "0")}`;
    const schools = await tx.$queryRaw<
      SchoolRecord[]
    >(Prisma.sql`
      INSERT INTO school_erp.schools (
        organization_id,
        school_code,
        name,
        legal_name,
        school_type_id,
        education_board_id,
        affiliation_number,
        contact_person,
        email,
        phone,
        website,
        address,
        city,
        state,
        postal_code,
        created_by_super_admin_id,
        status
      )
      VALUES (
        ${data.organization_id}::uuid,
        ${schoolCode},
        ${data.name},
        ${data.legal_name ?? null},
        ${data.school_type_id}::uuid,
        ${data.education_board_id}::uuid,
        ${data.affiliation_number ?? null},
        ${data.contact_person},
        ${data.email},
        ${data.phone},
        ${data.website ?? null},
        ${data.address},
        ${data.city},
        ${data.state},
        ${data.postal_code},
        ${actor.id}::uuid,
        'active'
      )
      RETURNING
        id,
        organization_id,
        school_code,
        name,
        legal_name,
        school_type_id,
        education_board_id,
        affiliation_number,
        contact_person,
        email,
        phone,
        website,
        address,
        city,
        state,
        postal_code,
        country,
        timezone,
        currency,
        status,
        created_at,
        updated_at
    `);const school = schools[0];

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
    `).catch((error: unknown) => {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2010" &&
        String(error.meta?.code) === "23505"
      ) {
        throw new StudentError(
          409,
          "Username or email already exists"
        );
      }
      throw error;
    });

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

        // Associate initial administrator with main campus.
    await tx.users.update({
      where: {
        id: admin.id,
      },
      data: {
        campus_id: campus.id,
      },
    });
    // Verify inherited product feature configuration.
    // Do not create unnecessary school-specific overrides.
    const featurePolicy = await tx.$queryRaw<
      {
        total: number;
        enabled: number;
        invalid_core: number;
        invalid_unavailable: number;
      }[]
    >(Prisma.sql`
      SELECT
        COUNT(*)::integer AS total,
        COUNT(*) FILTER (
          WHERE is_enabled = true
        )::integer AS enabled,
        COUNT(*) FILTER (
          WHERE is_core = true
            AND is_enabled IS DISTINCT FROM true
        )::integer AS invalid_core,
        COUNT(*) FILTER (
          WHERE is_available = false
            AND is_enabled IS DISTINCT FROM false
        )::integer AS invalid_unavailable
      FROM school_erp.v_school_features
      WHERE school_id = ${school.id}::uuid
    `);
    const expectedFeatures =
      await tx.product_features.count();
    const policy = featurePolicy[0];
    if (
      !policy ||
      expectedFeatures === 0 ||
      policy.total !== expectedFeatures ||
      policy.invalid_core > 0 ||
      policy.invalid_unavailable > 0
    ) {
      throw new StudentError(
        500,
        "School feature initialization failed"
      );
    }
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
      features_initialized: policy.total,
      enabled_features: policy.enabled,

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
  }));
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
      const escapedSearch = filters.search.replace(
        /[\\%_]/g,
        character => "\\" + character
      );
      const search = "%" + escapedSearch + "%";

      conditions.push(Prisma.sql`
        (
          s.name ILIKE ${search}
          OR s.school_code ILIKE ${search}
          OR o.name ILIKE ${search}
          OR s.city ILIKE ${search}
          OR s.contact_person ILIKE ${search}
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
        s.legal_name,
        s.school_type_id,
        s.education_board_id,
        s.affiliation_number,
        s.contact_person,
        s.website,
        s.city,
        s.state,
        s.postal_code,
        s.country,
        s.timezone,
        s.currency,
        s.updated_at,
        (
          SELECT name
          FROM school_erp.master_values
          WHERE id = s.school_type_id
        ) AS school_type_name,
        (
          SELECT name
          FROM school_erp.master_values
          WHERE id = s.education_board_id
        ) AS education_board_name,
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

        if (data.school_type_id) {
      await validateSchoolMasterValue(
        tx,
        data.school_type_id,
        "SCHOOL_TYPE"
      );
    }
    if (data.education_board_id) {
      await validateSchoolMasterValue(
        tx,
        data.education_board_id,
        "EDUCATION_BOARD"
      );
    }
    await tx.schools.update({
      where: {
        id: schoolId,
      },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });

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
      await validateActiveOrganization(
        tx,
        school.organization_id
      );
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

          SET revoked_at = CURRENT_TIMESTAMP,
              revocation_reason = 'SCHOOL_DEACTIVATED'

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

export async function getNextSchoolCode(
  actor: SuperAdminActor
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    const rows = await tx.$queryRaw<
      { next_code: number }[]
    >(Prisma.sql`
      SELECT (
        CASE
          WHEN is_called THEN last_value + 1
          ELSE last_value
        END
      )::integer AS next_code
      FROM school_erp.school_code_seq
    `);
    const nextCode = rows[0]?.next_code;
    if (!nextCode || nextCode > 999) {
      throw new StudentError(
        409,
        "School code limit reached"
      );
    }
    return {
      school_code:
        "SC" + String(nextCode).padStart(3, "0"),
    };
  });
}
