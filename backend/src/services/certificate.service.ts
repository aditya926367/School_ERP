
import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { createNotification } from "./notification.service";

import type {
  CommunicationActor,
} from "./notification.service";

import type {
  CreateCertificateTemplateInput,
  UpdateCertificateTemplateInput,
  CertificateTemplateQueryInput,
  IssueCertificateInput,
  CertificateQueryInput,
  PersonalCertificateQueryInput,
} from "../validations/admin/certificate.validation";

interface TemplateRecord {
  id: string;
  code: string;
  title: string;
  certificate_type: string;
  body_template: string;
  is_active: boolean;
}

interface CertificateRecord {
  id: string;
  student_id: string;
  template_id: string;
  academic_year_id: string | null;
  certificate_no: string;
  certificate_type: string | null;
  rendered_body: string | null;
  is_locked: boolean;
  revoked_at: Date | null;
}

interface StudentSnapshot {
  student_id: string;
  student_name: string;
  admission_no: string;
  date_of_birth: string | null;
  class_name: string;
  section_name: string | null;
  academic_year: string;
  student_status: string;
  enrollment_status: string;
}

interface SchoolSnapshot {
  school_name: string;
  school_code: string;
  school_address: string | null;
}

const today = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

const allowedPlaceholders = new Set([
  "student_name",
  "admission_no",
  "date_of_birth",
  "class_name",
  "section_name",
  "academic_year",
  "school_name",
  "school_code",
  "school_address",
  "certificate_no",
  "issue_date",
]);

function requireAdmin(actor: CommunicationActor) {
  if (!actor.roles.includes("admin")) {
    throw new StudentError(403, "Admin access required");
  }
}

function validateTemplate(body: string) {
  const matches = body.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g);

  for (const match of matches) {
    const key = match[1]?.trim() ?? "";

    if (!allowedPlaceholders.has(key)) {
      throw new StudentError(
        400,
        `Unsupported template placeholder: ${key}`
      );
    }
  }

  const remaining = body.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, "");

  if (remaining.includes("{{") || remaining.includes("}}")) {
    throw new StudentError(400, "Invalid template placeholder");
  }
}

function renderTemplate(
  body: string,
  values: Record<string, string | null>
) {
  validateTemplate(body);

  return body.replace(
    /\{\{\s*([^{}]+?)\s*\}\}/g,
    (_, key: string) => values[key.trim()] ?? ""
  );
}

function generateCertificateNo() {
  return `CERT-${randomUUID().replace(/-/g, "").toUpperCase()}`;
}

async function requireTemplate(
  tx: Prisma.TransactionClient,
  schoolId: string,
  templateId: string,
  lock = false
) {
  const rows = await tx.$queryRaw<TemplateRecord[]>(
    Prisma.sql`
      SELECT *
      FROM school_erp.certificate_templates
      WHERE school_id = ${schoolId}::uuid
        AND id = ${templateId}::uuid
      ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Certificate template not found");
  }

  return rows[0];
}

async function requireCertificate(
  tx: Prisma.TransactionClient,
  schoolId: string,
  certificateId: string,
  lock = false
) {
  const rows = await tx.$queryRaw<CertificateRecord[]>(
    Prisma.sql`
      SELECT *
      FROM school_erp.issued_certificates
      WHERE school_id = ${schoolId}::uuid
        AND id = ${certificateId}::uuid
      ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Certificate not found");
  }

  return rows[0];
}

const certificateDetailsQuery = Prisma.sql`
  SELECT
    c.*,
    COALESCE(
      c.certificate_title,
      t.title
    ) AS display_title,
    COALESCE(
      c.certificate_type,
      t.certificate_type
    ) AS display_type,
    CONCAT_WS(' ', s.first_name, s.last_name) AS student_name,
    s.admission_no,
    u.full_name AS issued_by_name,
    CASE
      WHEN c.revoked_at IS NOT NULL THEN 'revoked'
      WHEN c.is_locked = true THEN 'issued'
      ELSE 'draft'
    END AS status
  FROM school_erp.issued_certificates c
  JOIN school_erp.certificate_templates t
    ON t.school_id = c.school_id
    AND t.id = c.template_id
  JOIN school_erp.students s
    ON s.school_id = c.school_id
    AND s.id = c.student_id
  LEFT JOIN school_erp.users u
    ON u.school_id = c.school_id
    AND u.id = c.issued_by_user_id
`;

async function readCertificate(
  tx: Prisma.TransactionClient,
  schoolId: string,
  certificateId: string
) {
  const rows = await tx.$queryRaw<unknown[]>(
    Prisma.sql`
      ${certificateDetailsQuery}
      WHERE c.school_id = ${schoolId}::uuid
        AND c.id = ${certificateId}::uuid
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Certificate not found");
  }

  return rows[0];
}

// TEMPLATE MANAGEMENT

export async function createCertificateTemplate(
  actor: CommunicationActor,
  data: CreateCertificateTemplateInput
) {
  requireAdmin(actor);
  validateTemplate(data.body_template);

  const rows = await prisma.$queryRaw<unknown[]>(
    Prisma.sql`
      INSERT INTO school_erp.certificate_templates (
        school_id,
        code,
        title,
        certificate_type,
        body_template,
        is_active
      )
      VALUES (
        ${actor.schoolId}::uuid,
        ${data.code},
        ${data.title},
        ${data.certificate_type},
        ${data.body_template},
        true
      )
      ON CONFLICT DO NOTHING
      RETURNING *
    `
  );

  if (!rows[0]) {
    throw new StudentError(409, "Template code already exists");
  }

  return rows[0];
}

export async function getCertificateTemplates(
  actor: CommunicationActor,
  filters: CertificateTemplateQueryInput
) {
  requireAdmin(actor);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`school_id = ${actor.schoolId}::uuid`,
  ];

  if (filters.certificate_type) {
    conditions.push(Prisma.sql`
      certificate_type = ${filters.certificate_type}
    `);
  }

  if (filters.active_only) {
    conditions.push(Prisma.sql`is_active = true`);
  }

  if (filters.search) {
    const search = `%${filters.search}%`;

    conditions.push(Prisma.sql`
      (title ILIKE ${search} OR code ILIKE ${search})
    `);
  }

  const where = Prisma.join(conditions, " AND ");

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        SELECT *
        FROM school_erp.certificate_templates
        WHERE ${where}
        ORDER BY created_at DESC, id
        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<{ total: number }[]>(
      Prisma.sql`
        SELECT COUNT(*)::integer AS total
        FROM school_erp.certificate_templates
        WHERE ${where}
      `
    );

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

export async function getCertificateTemplateById(
  actor: CommunicationActor,
  templateId: string
) {
  requireAdmin(actor);

  return requireTemplate(
    prisma,
    actor.schoolId,
    templateId
  );
}

export async function updateCertificateTemplate(
  actor: CommunicationActor,
  templateId: string,
  data: UpdateCertificateTemplateInput
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const template = await requireTemplate(
      tx,
      actor.schoolId,
      templateId,
      true
    );

    const body = data.body_template ?? template.body_template;

    validateTemplate(body);

    const rows = await tx.$queryRaw<unknown[]>(
      Prisma.sql`
        UPDATE school_erp.certificate_templates
        SET
          title = ${data.title ?? template.title},
          body_template = ${body},
          updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid
          AND id = ${templateId}::uuid
        RETURNING *
      `
    );

    return rows[0];
  }, {
    isolationLevel: "Serializable",
  });
}

export async function updateCertificateTemplateStatus(
  actor: CommunicationActor,
  templateId: string,
  isActive: boolean
) {
  requireAdmin(actor);

  const rows = await prisma.$queryRaw<unknown[]>(
    Prisma.sql`
      UPDATE school_erp.certificate_templates
      SET
        is_active = ${isActive},
        updated_at = CURRENT_TIMESTAMP
      WHERE school_id = ${actor.schoolId}::uuid
        AND id = ${templateId}::uuid
      RETURNING *
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Certificate template not found");
  }

  return rows[0];
}

// STUDENT AND SCHOOL SNAPSHOTS

async function getStudentSnapshot(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  academicYearId: string
) {
  const rows = await tx.$queryRaw<StudentSnapshot[]>(
    Prisma.sql`
      SELECT
        st.id AS student_id,
        CONCAT_WS(' ', st.first_name, st.last_name) AS student_name,
        st.admission_no,
        st.date_of_birth::text AS date_of_birth,
        st.status AS student_status,
        e.status AS enrollment_status,
        c.name AS class_name,
        s.name AS section_name,
        y.name AS academic_year
      FROM school_erp.students st
      JOIN school_erp.student_enrollments e
        ON e.school_id = st.school_id
        AND e.student_id = st.id
      JOIN school_erp.academic_years y
        ON y.school_id = e.school_id
        AND y.id = e.academic_year_id
      JOIN school_erp.classes c
        ON c.school_id = e.school_id
        AND c.id = e.class_id
      LEFT JOIN school_erp.sections s
        ON s.school_id = e.school_id
        AND s.id = e.section_id
      WHERE st.school_id = ${schoolId}::uuid
        AND st.id = ${studentId}::uuid
        AND e.academic_year_id = ${academicYearId}::uuid
    `
  );

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Student enrollment not found for the selected academic year"
    );
  }

  return rows[0];
}

async function getSchoolSnapshot(
  tx: Prisma.TransactionClient,
  schoolId: string
) {
  const rows = await tx.$queryRaw<SchoolSnapshot[]>(
    Prisma.sql`
      SELECT
        name AS school_name,
        school_code,
        address AS school_address
      FROM school_erp.schools
      WHERE id = ${schoolId}::uuid
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "School not found");
  }

  return rows[0];
}

function validateStudentEligibility(
  type: string,
  student: StudentSnapshot
) {
  if (
    type === "bonafide" &&
    (
      student.student_status !== "active" ||
      student.enrollment_status !== "active"
    )
  ) {
    throw new StudentError(
      409,
      "Bonafide certificate requires an active student enrollment"
    );
  }

  if (
    type === "transfer" &&
    (
      student.student_status !== "transferred" ||
      student.enrollment_status !== "transferred"
    )
  ) {
    throw new StudentError(
      409,
      "Complete the student transfer process before preparing a transfer certificate"
    );
  }
}

// CREATE CERTIFICATE DRAFT

export async function issueCertificate(
  actor: CommunicationActor,
  data: IssueCertificateInput
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const template = await requireTemplate(
      tx,
      actor.schoolId,
      data.template_id,
      true
    );

    if (!template.is_active) {
      throw new StudentError(409, "Certificate template is inactive");
    }

    const student = await getStudentSnapshot(
      tx,
      actor.schoolId,
      data.student_id,
      data.academic_year_id
    );

    validateStudentEligibility(
      template.certificate_type,
      student
    );

    const school = await getSchoolSnapshot(
      tx,
      actor.schoolId
    );

    const dates = await tx.$queryRaw<{ issue_date: string }[]>(
      Prisma.sql`
        SELECT ${today}::text AS issue_date
      `
    );

    const issueDate = dates[0]!.issue_date;
    const certificateNo = generateCertificateNo();

    const renderedBody = renderTemplate(
      template.body_template,
      {
        ...student,
        ...school,
        certificate_no: certificateNo,
        issue_date: issueDate,
      }
    );

    const rows = await tx.$queryRaw<{ id: string }[]>(
      Prisma.sql`
        INSERT INTO school_erp.issued_certificates (
          school_id,
          template_id,
          student_id,
          academic_year_id,
          certificate_no,
          certificate_type,
          certificate_title,
          rendered_body,
          student_snapshot,
          school_snapshot,
          issue_date,
          remarks,
          issued_by_user_id,
          is_locked
        )
        VALUES (
          ${actor.schoolId}::uuid,
          ${template.id}::uuid,
          ${data.student_id}::uuid,
          ${data.academic_year_id}::uuid,
          ${certificateNo},
          ${template.certificate_type},
          ${template.title},
          ${renderedBody},
          ${JSON.stringify(student)}::jsonb,
          ${JSON.stringify(school)}::jsonb,
          ${issueDate}::date,
          ${data.remarks ?? null},
          ${actor.userId}::uuid,
          false
        )
        RETURNING id
      `
    );

    return readCertificate(
      tx,
      actor.schoolId,
      rows[0]!.id
    );
  }, {
    isolationLevel: "Serializable",
  });
}

// CERTIFICATE LIST

export async function getCertificates(
  actor: CommunicationActor,
  filters: CertificateQueryInput
) {
  requireAdmin(actor);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`c.school_id = ${actor.schoolId}::uuid`,
  ];

  if (filters.student_id) {
    conditions.push(Prisma.sql`
      c.student_id = ${filters.student_id}::uuid
    `);
  }

  if (filters.academic_year_id) {
    conditions.push(Prisma.sql`
      c.academic_year_id = ${filters.academic_year_id}::uuid
    `);
  }

  if (filters.certificate_type) {
    conditions.push(Prisma.sql`
      COALESCE(c.certificate_type, t.certificate_type)
        = ${filters.certificate_type}
    `);
  }

  if (filters.status === "draft") {
    conditions.push(Prisma.sql`c.is_locked = false`);
  }

  if (filters.status === "issued") {
    conditions.push(Prisma.sql`
      c.is_locked = true AND c.revoked_at IS NULL
    `);
  }

  if (filters.status === "revoked") {
    conditions.push(Prisma.sql`c.revoked_at IS NOT NULL`);
  }

  if (filters.search) {
    const search = `%${filters.search}%`;

    conditions.push(Prisma.sql`
      (
        c.certificate_no ILIKE ${search}
        OR s.admission_no ILIKE ${search}
        OR CONCAT_WS(' ', s.first_name, s.last_name) ILIKE ${search}
      )
    `);
  }

  const base = Prisma.sql`
    WITH certificates AS (
      ${certificateDetailsQuery}
      WHERE ${Prisma.join(conditions, " AND ")}
    )
  `;

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        ${base}
        SELECT *
        FROM certificates
        ORDER BY created_at DESC, id
        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const summaries = await tx.$queryRaw<
      {
        total: number;
        draft_count: number;
        issued_count: number;
        revoked_count: number;
      }[]
    >(
      Prisma.sql`
        ${base}
        SELECT
          COUNT(*)::integer AS total,
          COUNT(*) FILTER (
            WHERE status = 'draft'
          )::integer AS draft_count,
          COUNT(*) FILTER (
            WHERE status = 'issued'
          )::integer AS issued_count,
          COUNT(*) FILTER (
            WHERE status = 'revoked'
          )::integer AS revoked_count
        FROM certificates
      `
    );

    const summary = summaries[0]!;

    return {
      records,
      summary,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total: summary.total,
        totalPages: Math.ceil(summary.total / filters.limit),
      },
    };
  }, {
    isolationLevel: "RepeatableRead",
  });
}

export async function getCertificateById(
  actor: CommunicationActor,
  certificateId: string
) {
  requireAdmin(actor);

  return readCertificate(
    prisma,
    actor.schoolId,
    certificateId
  );
}

export async function updateCertificate(
  actor: CommunicationActor,
  certificateId: string,
  remarks: string | null
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const certificate = await requireCertificate(
      tx,
      actor.schoolId,
      certificateId,
      true
    );

    if (certificate.is_locked) {
      throw new StudentError(409, "Issued certificate cannot be edited");
    }

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.issued_certificates
        SET
          remarks = ${remarks},
          updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid
          AND id = ${certificateId}::uuid
      `
    );

    return readCertificate(
      tx,
      actor.schoolId,
      certificateId
    );
  }, {
    isolationLevel: "Serializable",
  });
}

// FINALIZE AND ISSUE CERTIFICATE

export async function lockCertificate(
  actor: CommunicationActor,
  certificateId: string
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const certificate = await requireCertificate(
      tx,
      actor.schoolId,
      certificateId,
      true
    );

    if (certificate.is_locked) {
      throw new StudentError(409, "Certificate is already finalized");
    }

    if (
      !certificate.rendered_body ||
      !certificate.academic_year_id ||
      !certificate.certificate_type
    ) {
      throw new StudentError(
        409,
        "Certificate snapshot is incomplete"
      );
    }

    const student = await getStudentSnapshot(
      tx,
      actor.schoolId,
      certificate.student_id,
      certificate.academic_year_id
    );

    validateStudentEligibility(
      certificate.certificate_type,
      student
    );

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.issued_certificates
        SET
          is_locked = true,
          locked_at = CURRENT_TIMESTAMP,
          locked_by_user_id = ${actor.userId}::uuid,
          updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid
          AND id = ${certificateId}::uuid
      `
    );

    const recipients = await tx.$queryRaw<{ user_id: string }[]>(
      Prisma.sql`
        SELECT st.user_id
        FROM school_erp.students st
        WHERE st.school_id = ${actor.schoolId}::uuid
          AND st.id = ${certificate.student_id}::uuid
          AND st.user_id IS NOT NULL

        UNION

        SELECT pg.user_id
        FROM school_erp.student_guardians sg
        JOIN school_erp.parents_guardians pg
          ON pg.school_id = sg.school_id
          AND pg.id = sg.guardian_id
        WHERE sg.school_id = ${actor.schoolId}::uuid
          AND sg.student_id = ${certificate.student_id}::uuid
          AND pg.user_id IS NOT NULL
      `
    );

    for (const recipient of recipients) {
      await createNotification(tx, {
        school_id: actor.schoolId,
        user_id: recipient.user_id,
        title: "Certificate issued",
        body: "A student certificate is available in your portal.",
        notification_type: "general",
        reference_id: certificateId,
      });
    }

    return readCertificate(
      tx,
      actor.schoolId,
      certificateId
    );
  }, {
    isolationLevel: "Serializable",
    timeout: 30000,
  });
}

// REVOKE ISSUED CERTIFICATE

export async function revokeCertificate(
  actor: CommunicationActor,
  certificateId: string,
  reason: string
) {
  requireAdmin(actor);

  return prisma.$transaction(async tx => {
    const certificate = await requireCertificate(
      tx,
      actor.schoolId,
      certificateId,
      true
    );

    if (!certificate.is_locked || certificate.revoked_at) {
      throw new StudentError(
        409,
        "Only valid issued certificates can be revoked"
      );
    }

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE school_erp.issued_certificates
        SET
          revoked_at = CURRENT_TIMESTAMP,
          revoked_by_user_id = ${actor.userId}::uuid,
          revocation_reason = ${reason},
          updated_at = CURRENT_TIMESTAMP
        WHERE school_id = ${actor.schoolId}::uuid
          AND id = ${certificateId}::uuid
      `
    );

    return readCertificate(
      tx,
      actor.schoolId,
      certificateId
    );
  }, {
    isolationLevel: "Serializable",
  });
}

// PERSONAL CERTIFICATE ACCESS

function personalAccess(
  actor: CommunicationActor,
  portal: "student" | "parent"
) {
  if (!actor.roles.includes(portal)) {
    throw new StudentError(403, "Certificate access denied");
  }

  if (portal === "student") {
    return Prisma.sql`
      EXISTS (
        SELECT 1
        FROM school_erp.students st
        WHERE st.school_id = c.school_id
          AND st.id = c.student_id
          AND st.user_id = ${actor.userId}::uuid
      )
    `;
  }

  return Prisma.sql`
    EXISTS (
      SELECT 1
      FROM school_erp.student_guardians sg
      JOIN school_erp.parents_guardians pg
        ON pg.school_id = sg.school_id
        AND pg.id = sg.guardian_id
      WHERE sg.school_id = c.school_id
        AND sg.student_id = c.student_id
        AND pg.user_id = ${actor.userId}::uuid
    )
  `;
}

const personalQuery = Prisma.sql`
  SELECT
    c.id,
    c.student_id,
    c.certificate_no,
    c.certificate_title,
    c.certificate_type,
    c.issue_date,
    c.rendered_body,
    c.student_snapshot,
    c.school_snapshot,
    c.locked_at
  FROM school_erp.issued_certificates c
`;

export async function getMyCertificates(
  actor: CommunicationActor,
  portal: "student" | "parent",
  filters: PersonalCertificateQueryInput
) {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`c.school_id = ${actor.schoolId}::uuid`,
    Prisma.sql`c.is_locked = true`,
    Prisma.sql`c.revoked_at IS NULL`,
    Prisma.sql`c.rendered_body IS NOT NULL`,
    personalAccess(actor, portal),
  ];

  if (filters.certificate_type) {
    conditions.push(Prisma.sql`
      c.certificate_type = ${filters.certificate_type}
    `);
  }

  const base = Prisma.sql`
    WITH certificates AS (
      ${personalQuery}
      WHERE ${Prisma.join(conditions, " AND ")}
    )
  `;

  return prisma.$transaction(async tx => {
    const records = await tx.$queryRaw(
      Prisma.sql`
        ${base}
        SELECT *
        FROM certificates
        ORDER BY issue_date DESC, id
        LIMIT ${filters.limit}
        OFFSET ${(filters.page - 1) * filters.limit}
      `
    );

    const counts = await tx.$queryRaw<{ total: number }[]>(
      Prisma.sql`
        ${base}
        SELECT COUNT(*)::integer AS total
        FROM certificates
      `
    );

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

export async function getMyCertificateById(
  actor: CommunicationActor,
  portal: "student" | "parent",
  certificateId: string
) {
  const rows = await prisma.$queryRaw<unknown[]>(
    Prisma.sql`
      ${personalQuery}
      WHERE c.school_id = ${actor.schoolId}::uuid
        AND c.id = ${certificateId}::uuid
        AND c.is_locked = true
        AND c.revoked_at IS NULL
        AND c.rendered_body IS NOT NULL
        AND ${personalAccess(actor, portal)}
    `
  );

  if (!rows[0]) {
    throw new StudentError(404, "Certificate not found");
  }

  return rows[0];
}
