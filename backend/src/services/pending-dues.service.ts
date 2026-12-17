import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { loadFeatureAccess } from "../utils/feature-access";

import {
  StudentError,
} from "./student.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  PendingDuesQuery,
  CreateReminderInput,
  BulkReminderInput,
  ReminderHistoryQuery,
} from "../validations/accountant/pending-dues.validation";

// ==========================================
// FINANCE ACCESS CONTROL
// ==========================================

function requireFinanceAccess(actor: FinanceActor) {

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
// SCHOOL DATE
// ==========================================

const schoolToday = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

// ==========================================
// PENDING DUES REPORT TYPES
// ==========================================

interface DueRecord {
  reminded_today: boolean;
  invoice_id: string;
  invoice_no: string;
  student_id: string;
  admission_no: string;
  student_name: string;
  academic_year_id: string;
  academic_year: string;
  class_id: string | null;
  class_name: string | null;
  section_id: string | null;
  section_name: string | null;
  due_date: Date | null;
  total_amount: string;
  paid_amount: string;
  outstanding_amount: string;
  days_overdue: number;
  due_status: string;
  payment_status: string;
}

interface DueSummary {
  total_outstanding: string;
  total_overdue: string;
  total_upcoming: string;
  total_due_today: string;
  total_undated: string;
  outstanding_invoice_count: number;
  students_with_dues: number;
  overdue_student_count: number;
}

interface ClassDueRecord {
  class_id: string | null;
  class_name: string | null;
  academic_year_id: string;
  academic_year: string;
  total_outstanding: string;
  total_overdue: string;
  student_count: number;
  invoice_count: number;
}

interface ReminderRecord {
  id: string;
  school_id: string;
  student_id: string;
  invoice_id: string;
  reminder_date: Date;
  channel: string;
  outstanding_amount: Prisma.Decimal;
  message: string;
  status: string;
  requested_by_user_id: string;
  sent_at: Date | null;
  failure_reason: string | null;
  created_at: Date;
  updated_at: Date;
}

// ==========================================
// BUILD PENDING DUES QUERY
// ==========================================

function buildDuesQuery(
  schoolId: string,
  filters: PendingDuesQuery
) {

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      i.school_id = ${schoolId}::uuid
    `,

    Prisma.sql`
      i.status IN (
        'unpaid',
        'partially_paid',
        'paid'
      )
    `,
  ];

  if (filters.academic_year_id) {
    conditions.push(
      Prisma.sql`
        i.academic_year_id =
          ${filters.academic_year_id}::uuid
      `
    );
  }

  if (filters.student_id) {
    conditions.push(
      Prisma.sql`
        i.student_id =
          ${filters.student_id}::uuid
      `
    );
  }

  if (filters.class_id) {
    conditions.push(
      Prisma.sql`
        e.class_id =
          ${filters.class_id}::uuid
      `
    );
  }

  if (filters.section_id) {
    conditions.push(
      Prisma.sql`
        e.section_id =
          ${filters.section_id}::uuid
      `
    );
  }

  if (filters.from_date) {
    conditions.push(
      Prisma.sql`
        i.due_date >=
          ${filters.from_date}::date
      `
    );
  }

  if (filters.to_date) {
    conditions.push(
      Prisma.sql`
        i.due_date <=
          ${filters.to_date}::date
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`
        (
          s.admission_no ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            s.first_name,
            s.last_name
          ) ILIKE ${search}

          OR i.invoice_no ILIKE ${search}
        )
      `
    );
  }

  const dueConditions: Prisma.Sql[] = [
    Prisma.sql`outstanding_amount > 0`,
  ];

  if (filters.due_status === "overdue") {

    dueConditions.push(
      Prisma.sql`due_date < ${schoolToday}`
    );

  } else if (filters.due_status === "upcoming") {

    dueConditions.push(
      Prisma.sql`due_date > ${schoolToday}`
    );

  } else if (filters.due_status === "due_today") {

    dueConditions.push(
      Prisma.sql`due_date = ${schoolToday}`
    );

  } else if (filters.due_status === "undated") {

    dueConditions.push(
      Prisma.sql`due_date IS NULL`
    );
  }

  return Prisma.sql`

    WITH paid_amounts AS (

      SELECT
        a.school_id,
        a.student_id,
        a.invoice_id,

        SUM(a.amount) AS paid_amount

      FROM school_erp.payment_allocations a

      INNER JOIN school_erp.fee_payments p

        ON p.school_id = a.school_id

        AND p.student_id = a.student_id

        AND p.id = a.payment_id

      WHERE
        a.school_id = ${schoolId}::uuid

        AND p.status = 'success'

      GROUP BY
        a.school_id,
        a.student_id,
        a.invoice_id
    ),

    balances AS (

      SELECT

        i.id AS invoice_id,

        i.invoice_no,

        i.student_id,

        s.admission_no,

        CONCAT_WS(
          ' ',
          s.first_name,
          s.last_name
        ) AS student_name,

        i.academic_year_id,

        y.name AS academic_year,

        e.class_id,

        c.name AS class_name,

        e.section_id,

        sec.name AS section_name,

        i.due_date,

        i.total_amount,

        COALESCE(
          p.paid_amount,
          0
        ) AS paid_amount,

        i.total_amount -
          COALESCE(
            p.paid_amount,
            0
          ) AS outstanding_amount

      FROM school_erp.student_invoices i

      INNER JOIN school_erp.students s

        ON s.school_id = i.school_id

        AND s.id = i.student_id

      INNER JOIN school_erp.academic_years y

        ON y.school_id = i.school_id

        AND y.id = i.academic_year_id

      LEFT JOIN school_erp.student_enrollments e

        ON e.school_id = i.school_id

        AND e.student_id = i.student_id

        AND e.academic_year_id = i.academic_year_id

      LEFT JOIN school_erp.classes c

        ON c.school_id = e.school_id

        AND c.id = e.class_id

      LEFT JOIN school_erp.sections sec

        ON sec.school_id = e.school_id

        AND sec.class_id = e.class_id

        AND sec.id = e.section_id

      LEFT JOIN paid_amounts p

        ON p.school_id = i.school_id

        AND p.student_id = i.student_id

        AND p.invoice_id = i.id

      WHERE
        ${Prisma.join(conditions, " AND ")}
    ),

    dues AS (

      SELECT *

      FROM balances

      WHERE
        ${Prisma.join(dueConditions, " AND ")}
    )

  `;
}

// ==========================================
// 1. GET PENDING DUES
// ==========================================

export async function getPendingDues(
  actor: FinanceActor,
  filters: PendingDuesQuery
) {

  requireFinanceAccess(actor);

  const baseQuery = buildDuesQuery(
    actor.schoolId,
    filters
  );

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      const records = await tx.$queryRaw<DueRecord[]>(
        Prisma.sql`

          ${baseQuery}

          SELECT

            invoice_id,
            EXISTS (
              SELECT 1 FROM school_erp.fee_reminders r
              WHERE r.school_id = ${actor.schoolId}::uuid
                AND r.invoice_id = dues.invoice_id
                AND r.channel = 'in_app'
                AND r.status <> 'queued'
                AND r.reminder_date = ${schoolToday}
            ) AS reminded_today,
            invoice_no,
            student_id,
            admission_no,
            student_name,
            academic_year_id,
            academic_year,
            class_id,
            class_name,
            section_id,
            section_name,
            due_date,

            total_amount::text,

            paid_amount::text,

            outstanding_amount::text,

            GREATEST(
              0,
              COALESCE(
                ${schoolToday} - due_date,
                0
              )
            )::integer AS days_overdue,

            CASE

              WHEN due_date IS NULL
                THEN 'undated'

              WHEN due_date < ${schoolToday}
                THEN 'overdue'

              WHEN due_date = ${schoolToday}
                THEN 'due_today'

              ELSE 'upcoming'

            END AS due_status,

            CASE

              WHEN paid_amount > 0
                THEN 'partially_paid'

              ELSE 'unpaid'

            END AS payment_status

          FROM dues

          ORDER BY
            due_date ASC NULLS LAST,
            invoice_id ASC

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summaries = await tx.$queryRaw<DueSummary[]>(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COALESCE(
              SUM(outstanding_amount),
              0
            )::text AS total_outstanding,

            COALESCE(
              SUM(outstanding_amount) FILTER (
                WHERE due_date < ${schoolToday}
              ),
              0
            )::text AS total_overdue,

            COALESCE(
              SUM(outstanding_amount) FILTER (
                WHERE due_date > ${schoolToday}
              ),
              0
            )::text AS total_upcoming,

            COALESCE(
              SUM(outstanding_amount) FILTER (
                WHERE due_date = ${schoolToday}
              ),
              0
            )::text AS total_due_today,

            COALESCE(
              SUM(outstanding_amount) FILTER (
                WHERE due_date IS NULL
              ),
              0
            )::text AS total_undated,

            COUNT(*)::integer
              AS outstanding_invoice_count,

            COUNT(DISTINCT student_id)::integer
              AS students_with_dues,

            COUNT(DISTINCT student_id) FILTER (
              WHERE due_date < ${schoolToday}
            )::integer AS overdue_student_count

          FROM dues

        `
      );

      const summary = summaries[0];

      const total =
        summary?.outstanding_invoice_count ?? 0;

      return {
        summary,

        invoices: records,

        pagination: {
          page: filters.page,
          limit: filters.limit,
          total,

          totalPages: Math.ceil(
            total / filters.limit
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
// 2. CLASS-WISE PENDING DUES
// ==========================================

export async function getClassWiseDues(
  actor: FinanceActor,
  filters: PendingDuesQuery
) {

  requireFinanceAccess(actor);

  const baseQuery = buildDuesQuery(
    actor.schoolId,
    filters
  );

  const records = await prisma.$queryRaw<ClassDueRecord[]>(
    Prisma.sql`

      ${baseQuery}

      SELECT

        class_id,
        class_name,
        academic_year_id,
        academic_year,

        SUM(outstanding_amount)::text
          AS total_outstanding,

        COALESCE(
          SUM(outstanding_amount) FILTER (
            WHERE due_date < ${schoolToday}
          ),
          0
        )::text AS total_overdue,

        COUNT(DISTINCT student_id)::integer
          AS student_count,

        COUNT(*)::integer
          AS invoice_count

      FROM dues

      GROUP BY
        academic_year_id,
        academic_year,
        class_id,
        class_name

      ORDER BY
        SUM(outstanding_amount) DESC

    `
  );

  return {
    classes: records,
  };
}

// ==========================================
// 3. STUDENT-WISE PENDING DUES
// ==========================================

export async function getStudentWiseDues(
  actor: FinanceActor,
  filters: PendingDuesQuery
) {

  requireFinanceAccess(actor);

  const baseQuery = buildDuesQuery(
    actor.schoolId,
    filters
  );

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      const records = await tx.$queryRaw<
        {
          student_id: string;
          student_name: string;
          admission_no: string;
          total_outstanding: string;
          total_overdue: string;
          invoice_count: number;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            student_id,

            student_name,

            admission_no,

            SUM(outstanding_amount)::text
              AS total_outstanding,

            COALESCE(
              SUM(outstanding_amount) FILTER (
                WHERE due_date < ${schoolToday}
              ),
              0
            )::text AS total_overdue,

            COUNT(*)::integer
              AS invoice_count

          FROM dues

          GROUP BY
            student_id,
            student_name,
            admission_no

          ORDER BY
            SUM(outstanding_amount) DESC,
            student_id ASC

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const counts = await tx.$queryRaw<
        { total: number }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT
            COUNT(DISTINCT student_id)::integer
              AS total

          FROM dues

        `
      );

      const total = counts[0]?.total ?? 0;

      return {
        students: records,

        pagination: {
          page: filters.page,
          limit: filters.limit,
          total,

          totalPages: Math.ceil(
            total / filters.limit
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
// FORMAT REMINDER RESPONSE
// ==========================================

function formatReminder(reminder: ReminderRecord) {

  return {
    ...reminder,

    outstanding_amount:
      reminder.outstanding_amount.toFixed(2),
  };
}

// ==========================================
// CREATE REMINDER RECORD
// ==========================================

async function checkReminderAccess(actor: FinanceActor, channel: string) {
  requireFinanceAccess(actor);
  if (channel === "in_app") {
    const access = await loadFeatureAccess(actor.schoolId, ["MESSAGING", "NOTIFICATION"]);
    if (!access.MESSAGING || !access.NOTIFICATION) {
      throw new StudentError(403, "Enable school messaging and notifications to send in-app reminders.");
    }
  }
}

async function createReminderRecord(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  data: CreateReminderInput
) {

  const invoice = await tx.student_invoices.findFirst({
    where: {
      school_id: actor.schoolId,

      id: data.invoice_id,

      status: {
        in: [
          "unpaid",
          "partially_paid",
          "paid",
        ],
      },
    },

    include: {
      students: {
        select: {
          first_name: true,
          last_name: true,
        },
      },

      schools: {
        select: {
          name: true,
          currency: true,
        },
      },

      payment_allocations: {
        where: {
          fee_payments: {
            status: "success",
          },
        },

        select: {
          amount: true,
        },
      },
    },
  });

  if (!invoice) {
    throw new StudentError(
      404,
      "Payable invoice not found"
    );
  }

  const paid = invoice.payment_allocations.reduce(
    (sum, item) => sum.plus(item.amount),

    new Prisma.Decimal(0)
  );

  const outstanding =
    invoice.total_amount.minus(paid);

  if (outstanding.lessThanOrEqualTo(0)) {

    throw new StudentError(
      409,
      "Invoice has no outstanding amount"
    );
  }

  const studentName = [

    invoice.students.first_name,

    invoice.students.last_name,

  ].filter(Boolean).join(" ");

  const dueDate = invoice.due_date
    ? invoice.due_date.toISOString().slice(0, 10)
    : "Not specified";

  const message = data.channel === "in_app"
    ? `${studentName} · Invoice ${invoice.invoice_no} · Outstanding ${invoice.schools.currency} ${outstanding.toFixed(2)} · Due date ${dueDate}`
    :

    `Dear Parent/Guardian, ` +

    `an outstanding fee of ` +

    `${invoice.schools.currency} ` +

    `${outstanding.toFixed(2)} ` +

    `is pending for ${studentName}. ` +

    `Invoice: ${invoice.invoice_no}. ` +

    `Due date: ${dueDate}. ` +

    `Please contact the school accounts office ` +

    `for payment details. ` +

    `Regards, ${invoice.schools.name}.`;

  const rows = await tx.$queryRaw<ReminderRecord[]>(
    Prisma.sql`

      INSERT INTO school_erp.fee_reminders AS existing (

        school_id,

        student_id,

        invoice_id,

        reminder_date,

        channel,

        outstanding_amount,

        message,

        status,

        requested_by_user_id
      )

      VALUES (

        ${actor.schoolId}::uuid,

        ${invoice.student_id}::uuid,

        ${invoice.id}::uuid,

        ${schoolToday},

        ${data.channel},

        ${outstanding.toFixed(2)}::numeric,

        ${message},

        'queued',

        ${actor.userId}::uuid
      )

      ON CONFLICT (
        school_id,
        invoice_id,
        channel,
        reminder_date
      )

      -- A queued in-app row from before inbox delivery can be retried today.
      DO UPDATE SET message = EXCLUDED.message,
                    outstanding_amount = EXCLUDED.outstanding_amount,
                    updated_at = CURRENT_TIMESTAMP
      WHERE existing.channel = 'in_app' AND existing.status = 'queued'
        AND existing.student_id = EXCLUDED.student_id

      RETURNING *

    `
  );

  const reminder = rows[0];
  if (!reminder) return null;
  if (data.channel !== "in_app") return formatReminder(reminder);

  // Each bell alert points to the recipient's own message. Reading it clears the alert.
  const delivered = await tx.$executeRaw`
    WITH recipients AS (
      SELECT s.user_id FROM school_erp.students s
      WHERE s.school_id = ${actor.schoolId}::uuid AND s.id = ${invoice.student_id}::uuid
        AND s.status = 'active'
      UNION
      SELECT pg.user_id FROM school_erp.student_guardians sg
      JOIN school_erp.parents_guardians pg
        ON pg.school_id = sg.school_id AND pg.id = sg.guardian_id
      WHERE sg.school_id = ${actor.schoolId}::uuid AND sg.student_id = ${invoice.student_id}::uuid
    ), inbox AS (
      INSERT INTO school_erp.messages (school_id, sender_user_id, receiver_user_id, subject, body)
      SELECT u.school_id, ${actor.userId}::uuid, u.id, 'Fee reminder', ${message}
      FROM recipients r JOIN school_erp.users u ON u.id = r.user_id
      WHERE u.school_id = ${actor.schoolId}::uuid AND u.status = 'active'
      RETURNING id, school_id, receiver_user_id, subject, body
    )
    INSERT INTO school_erp.notifications (school_id, user_id, title, body, notification_type, reference_id)
    SELECT school_id, receiver_user_id, subject, body, 'message', id FROM inbox
  `;
  if (!delivered) {
    throw new StudentError(422, "No active student or guardian login is linked to this student.");
  }
  const sent = await tx.fee_reminders.update({
    where: { id: reminder.id },
    data: { status: "sent", sent_at: new Date(), updated_at: new Date() },
  });
  return formatReminder(sent);
}

// ==========================================
// 4. CREATE INDIVIDUAL REMINDER
// ==========================================

export async function createReminder(
  actor: FinanceActor,
  data: CreateReminderInput
) {

  await checkReminderAccess(actor, data.channel);

  return prisma.$transaction(
    async (tx) => {
      const reminder = await createReminderRecord(tx, actor, data);
      if (!reminder) {
        throw new StudentError(409, "A reminder already exists for this invoice and channel today");
      }
      return reminder;
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 5. CREATE BULK REMINDERS
// ==========================================

export async function createBulkReminders(
  actor: FinanceActor,
  data: BulkReminderInput
) {

  await checkReminderAccess(actor, data.channel);

  return prisma.$transaction(
    async (tx) => {

      const reminders = [];

      for (const invoiceId of data.invoice_ids) {

        const reminder =
          await createReminderRecord(
            tx,
            actor,
            {
              invoice_id: invoiceId,

              channel: data.channel,
            }
          );

        if (reminder) reminders.push(reminder);
      }

      return {
        queued_count: reminders.filter(row => row.status === "queued").length,
        sent_count: reminders.filter(row => row.status === "sent").length,
        duplicate_count: data.invoice_ids.length - reminders.length,

        reminders,
      };
    },

    {
      isolationLevel: "Serializable",

      timeout: 60000,
    }
  );
}

// ==========================================
// 6. GET REMINDER HISTORY
// ==========================================

export async function getReminderHistory(
  actor: FinanceActor,
  filters: ReminderHistoryQuery
) {

  requireFinanceAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (filters.student_id) {

    conditions.push(
      Prisma.sql`
        student_id =
          ${filters.student_id}::uuid
      `
    );
  }

  if (filters.invoice_id) {

    conditions.push(
      Prisma.sql`
        invoice_id =
          ${filters.invoice_id}::uuid
      `
    );
  }

  if (filters.channel) {

    conditions.push(
      Prisma.sql`
        channel = ${filters.channel}
      `
    );
  }

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        status = ${filters.status}
      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      const records =
        await tx.$queryRaw<ReminderRecord[]>(
          Prisma.sql`

            SELECT *

            FROM school_erp.fee_reminders

            WHERE ${where}

            ORDER BY
              created_at DESC,
              id ASC

            LIMIT ${filters.limit}

            OFFSET ${offset}

          `
        );

      const counts = await tx.$queryRaw<
        { total: number }[]
      >(
        Prisma.sql`

          SELECT COUNT(*)::integer AS total

          FROM school_erp.fee_reminders

          WHERE ${where}

        `
      );

      const total = counts[0]?.total ?? 0;

      return {
        reminders: records.map(formatReminder),

        pagination: {
          page: filters.page,
          limit: filters.limit,
          total,

          totalPages: Math.ceil(
            total / filters.limit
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
// 7. CANCEL QUEUED REMINDER
// ==========================================

export async function cancelReminder(
  actor: FinanceActor,
  reminderId: string
) {

  requireFinanceAccess(actor);

  const records =
    await prisma.$queryRaw<ReminderRecord[]>(
      Prisma.sql`

        UPDATE school_erp.fee_reminders

        SET

          status = 'cancelled',

          updated_at = CURRENT_TIMESTAMP

        WHERE

          school_id = ${actor.schoolId}::uuid

          AND id = ${reminderId}::uuid

          AND status = 'queued'

        RETURNING *

      `
    );

  if (!records.length) {

    throw new StudentError(
      409,
      "Queued reminder not found or cannot be cancelled"
    );
  }

  return formatReminder(records[0]!);
}
