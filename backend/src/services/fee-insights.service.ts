// ======================================================================
// Accountant fee insight pages (read from the real fee tables)
//   Fee Logs           -> payments, bills, fee assignments, fee audit entries
//   Monthly Projection -> bills by due month vs payments by payment month
//   Reconciliation     -> payments per day vs the bank amount typed by the
//                         accountant (table fee_reconciliations)
// ======================================================================

import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";

import { StudentError } from "./student.service";
import type { CommunicationActor } from "./notification.service";
import { createAuditLog } from "./audit-log.service";
import type {
  FeeLogQueryInput,
  FeeProjectionQueryInput,
  ReconciliationRangeInput,
  SaveBankAmountInput,
} from "../validations/accountant/fee-insights.validation";

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);

// ==========================================
// 1. FEE LOGS
// ==========================================

type LogRow = {
  time: Date;
  user_name: string | null;
  action: string;
  detail: string;
  amount: Prisma.Decimal | null;
  reference: string | null;
};

export async function getFeeLogs(schoolId: string, filters: FeeLogQueryInput) {
  const from = filters.from_date;
  const to = filters.to_date;
  const search = filters.search ? `%${filters.search}%` : null;

  // Times are compared in India time, so "today" means the school's today
  const rows = await prisma.$queryRaw<LogRow[]>(Prisma.sql`
    WITH logs AS (
      SELECT p.created_at AS time,
             u.full_name AS user_name,
             CASE WHEN p.status = 'success' THEN 'Payment collected' ELSE 'Payment ' || p.status END AS action,
             CONCAT_WS(' ', s.first_name, s.last_name) || ' (' || s.admission_no || '), '
               || UPPER(REPLACE(p.payment_mode, '_', ' ')) AS detail,
             p.amount AS amount,
             p.receipt_no AS reference
      FROM school_erp.fee_payments p
      JOIN school_erp.students s ON s.school_id = p.school_id AND s.id = p.student_id
      LEFT JOIN school_erp.users u ON u.school_id = p.school_id AND u.id = p.collected_by_user_id
      WHERE p.school_id = ${schoolId}::uuid

      UNION ALL

      SELECT i.created_at,
             u.full_name,
             CASE WHEN i.status = 'cancelled' THEN 'Bill cancelled' ELSE 'Bill generated' END,
             CONCAT_WS(' ', s.first_name, s.last_name) || ' (' || s.admission_no || ')'
               || COALESCE(', ' || TO_CHAR(i.period_start, 'Mon YYYY'), ''),
             i.total_amount,
             i.invoice_no
      FROM school_erp.student_invoices i
      JOIN school_erp.students s ON s.school_id = i.school_id AND s.id = i.student_id
      LEFT JOIN school_erp.users u ON u.school_id = i.school_id AND u.id = i.generated_by_user_id
      WHERE i.school_id = ${schoolId}::uuid

      UNION ALL

      SELECT a.created_at,
             u.full_name,
             'Fee assigned',
             CONCAT_WS(' ', s.first_name, s.last_name) || ' (' || s.admission_no || ') to "' || f.name || '"',
             NULL,
             NULL
      FROM school_erp.student_fee_assignments a
      JOIN school_erp.students s ON s.school_id = a.school_id AND s.id = a.student_id
      JOIN school_erp.fee_structures f ON f.school_id = a.school_id AND f.id = a.fee_structure_id
      LEFT JOIN school_erp.users u ON u.school_id = a.school_id AND u.id = a.assigned_by_user_id
      WHERE a.school_id = ${schoolId}::uuid

      UNION ALL

      SELECT l.created_at,
             COALESCE(l.actor_name, u.full_name),
             INITCAP(LOWER(l.action)) || ' (fee settings)',
             l.description,
             NULL,
             NULL
      FROM school_erp.audit_logs l
      LEFT JOIN school_erp.users u ON u.school_id = l.school_id AND u.id = l.user_id
      WHERE l.school_id = ${schoolId}::uuid
        AND l.module = 'Fee Management'
    )
    SELECT * FROM logs
    WHERE (time AT TIME ZONE 'Asia/Kolkata')::date BETWEEN ${from}::date AND ${to}::date
      AND (
        ${search}::text IS NULL
        OR action ILIKE ${search}
        OR detail ILIKE ${search}
        OR COALESCE(user_name, '') ILIKE ${search}
        OR COALESCE(reference, '') ILIKE ${search}
      )
    ORDER BY time DESC
    LIMIT ${filters.limit}
  `);

  return {
    from_date: from,
    to_date: to,
    logs: rows.map((row) => ({
      time: row.time,
      user: row.user_name,
      action: row.action,
      detail: row.detail,
      amount: row.amount === null ? null : new Prisma.Decimal(row.amount).toFixed(2),
      reference: row.reference,
    })),
    truncated: rows.length === filters.limit,
  };
}

// ==========================================
// 2. MONTHLY PROJECTION
// ==========================================
// Each month of the academic year:
//   billed      -> bills due that month (not cancelled)
//   outstanding -> still unpaid on those bills
//   collected   -> payments received that month (any bill)

type MonthRow = {
  month: string; // YYYY-MM
  billed: Prisma.Decimal;
  outstanding: Prisma.Decimal;
  overdue: Prisma.Decimal;
  bill_count: number;
  collected: Prisma.Decimal;
  payment_count: number;
};

export async function getFeeProjection(schoolId: string, filters: FeeProjectionQueryInput) {
  const year = await prisma.academic_years.findFirst({
    where: filters.academic_year_id
      ? { school_id: schoolId, id: filters.academic_year_id }
      : { school_id: schoolId, is_current: true },
    select: { id: true, name: true, start_date: true, end_date: true },
  });
  if (!year) {
    throw new StudentError(filters.academic_year_id ? 404 : 409, filters.academic_year_id
      ? "Academic year not found"
      : "No current academic year is set");
  }

  const start = dateOnly(year.start_date);
  const end = dateOnly(year.end_date);

  const rows = await prisma.$queryRaw<MonthRow[]>(Prisma.sql`
    WITH months AS (
      SELECT TO_CHAR(m, 'YYYY-MM') AS month
      FROM generate_series(DATE_TRUNC('month', ${start}::date), DATE_TRUNC('month', ${end}::date), INTERVAL '1 month') AS m
    ),
    paid AS (
      SELECT a.invoice_id, SUM(a.amount) AS paid
      FROM school_erp.payment_allocations a
      JOIN school_erp.fee_payments p ON p.school_id = a.school_id AND p.student_id = a.student_id AND p.id = a.payment_id
      WHERE a.school_id = ${schoolId}::uuid AND p.status = 'success'
      GROUP BY a.invoice_id
    ),
    bills AS (
      SELECT TO_CHAR(COALESCE(i.due_date, i.invoice_date), 'YYYY-MM') AS month,
             SUM(i.total_amount) AS billed,
             SUM(GREATEST(i.total_amount - COALESCE(p.paid, 0), 0)) AS outstanding,
             SUM(CASE WHEN i.due_date < (NOW() AT TIME ZONE 'Asia/Kolkata')::date
                      THEN GREATEST(i.total_amount - COALESCE(p.paid, 0), 0) ELSE 0 END) AS overdue,
             COUNT(*)::int AS bill_count
      FROM school_erp.student_invoices i
      LEFT JOIN paid p ON p.invoice_id = i.id
      WHERE i.school_id = ${schoolId}::uuid
        AND i.academic_year_id = ${year.id}::uuid
        AND i.status <> 'cancelled'
      GROUP BY 1
    ),
    payments AS (
      SELECT TO_CHAR(payment_date, 'YYYY-MM') AS month,
             SUM(amount) AS collected,
             COUNT(*)::int AS payment_count
      FROM school_erp.fee_payments
      WHERE school_id = ${schoolId}::uuid
        AND status = 'success'
        AND payment_date BETWEEN ${start}::date AND ${end}::date
      GROUP BY 1
    )
    SELECT m.month,
           COALESCE(b.billed, 0) AS billed,
           COALESCE(b.outstanding, 0) AS outstanding,
           COALESCE(b.overdue, 0) AS overdue,
           COALESCE(b.bill_count, 0) AS bill_count,
           COALESCE(p.collected, 0) AS collected,
           COALESCE(p.payment_count, 0) AS payment_count
    FROM months m
    LEFT JOIN bills b ON b.month = m.month
    LEFT JOIN payments p ON p.month = m.month
    ORDER BY m.month
  `);

  const fixed = (v: Prisma.Decimal | number | string) => new Prisma.Decimal(v).toFixed(2);
  const months = rows.map((r) => ({
    month: r.month,
    billed: fixed(r.billed),
    outstanding: fixed(r.outstanding),
    overdue: fixed(r.overdue),
    bill_count: Number(r.bill_count),
    collected: fixed(r.collected),
    payment_count: Number(r.payment_count),
  }));
  const sum = (key: "billed" | "outstanding" | "overdue" | "collected") =>
    months.reduce((total, m) => total.plus(m[key]), new Prisma.Decimal(0)).toFixed(2);

  return {
    academic_year: { id: year.id, name: year.name, start_date: start, end_date: end },
    months,
    totals: {
      billed: sum("billed"),
      outstanding: sum("outstanding"),
      overdue: sum("overdue"),
      collected: sum("collected"),
    },
  };
}

// ==========================================
// 3. BANK RECONCILIATION
// ==========================================

type DayRow = {
  date: string;
  total: Prisma.Decimal;
  cash: Prisma.Decimal;
  non_cash: Prisma.Decimal;
  payment_count: number;
};

export async function getReconciliationDays(schoolId: string, filters: ReconciliationRangeInput) {
  const [days, saved] = await Promise.all([
    prisma.$queryRaw<DayRow[]>(Prisma.sql`
      SELECT TO_CHAR(payment_date, 'YYYY-MM-DD') AS date,
             SUM(amount) AS total,
             SUM(CASE WHEN payment_mode = 'cash' THEN amount ELSE 0 END) AS cash,
             SUM(CASE WHEN payment_mode <> 'cash' THEN amount ELSE 0 END) AS non_cash,
             COUNT(*)::int AS payment_count
      FROM school_erp.fee_payments
      WHERE school_id = ${schoolId}::uuid
        AND status = 'success'
        AND payment_date BETWEEN ${filters.from_date}::date AND ${filters.to_date}::date
      GROUP BY payment_date
    `),
    prisma.fee_reconciliations.findMany({
      where: {
        school_id: schoolId,
        statement_date: { gte: new Date(filters.from_date), lte: new Date(filters.to_date) },
      },
      include: { users: { select: { full_name: true } } },
    }),
  ]);

  // Every date that has payments or a saved bank amount, newest first
  const byDate = new Map<string, { recorded: DayRow | null; bank: (typeof saved)[number] | null }>();
  for (const d of days) byDate.set(d.date, { recorded: d, bank: null });
  for (const s of saved) {
    const key = dateOnly(s.statement_date);
    byDate.set(key, { recorded: byDate.get(key)?.recorded ?? null, bank: s });
  }

  const zero = new Prisma.Decimal(0);
  const records = [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, { recorded, bank }]) => {
      const total = recorded ? new Prisma.Decimal(recorded.total) : zero;
      const bankAmount = bank ? bank.bank_amount : null;
      const difference = bankAmount ? bankAmount.minus(total) : null;
      return {
        date,
        recorded_total: total.toFixed(2),
        cash: recorded ? new Prisma.Decimal(recorded.cash).toFixed(2) : "0.00",
        non_cash: recorded ? new Prisma.Decimal(recorded.non_cash).toFixed(2) : "0.00",
        payment_count: recorded ? Number(recorded.payment_count) : 0,
        bank_amount: bankAmount?.toFixed(2) ?? null,
        difference: difference?.toFixed(2) ?? null,
        result: difference === null ? "not_entered" : difference.isZero() ? "matched" : "mismatch",
        updated_by: bank?.users.full_name ?? null,
        updated_at: bank?.updated_at ?? null,
      };
    });

  const count = (r: string) => records.filter((x) => x.result === r).length;
  return {
    from_date: filters.from_date,
    to_date: filters.to_date,
    summary: {
      days: records.length,
      matched: count("matched"),
      mismatch: count("mismatch"),
      not_entered: count("not_entered"),
    },
    records,
  };
}

export async function saveBankAmount(actor: CommunicationActor, date: string, data: SaveBankAmountInput) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  if (date > today) throw new StudentError(400, "Bank statement date cannot be in the future");

  return prisma.$transaction(async (tx) => {
    const key = { school_id_statement_date: { school_id: actor.schoolId, statement_date: new Date(date) } };
    const before = await tx.fee_reconciliations.findUnique({ where: key });
    const row = await tx.fee_reconciliations.upsert({
      where: key,
      create: {
        school_id: actor.schoolId,
        statement_date: new Date(date),
        bank_amount: new Prisma.Decimal(data.bank_amount),
        updated_by_user_id: actor.userId,
      },
      update: {
        bank_amount: new Prisma.Decimal(data.bank_amount),
        updated_by_user_id: actor.userId,
      },
    });

    await createAuditLog(tx, actor, {
      action: before ? "UPDATE" : "CREATE",
      module: "Fee Management",
      description: `Bank statement amount for ${date} set to ₹${row.bank_amount.toFixed(2)}`,
      entity_type: "fee_reconciliations",
      old_values: before ? { bank_amount: before.bank_amount.toFixed(2) } : null,
      new_values: { date, bank_amount: row.bank_amount.toFixed(2) },
    });

    return { date, bank_amount: row.bank_amount.toFixed(2) };
  });
}

export async function clearBankAmount(actor: CommunicationActor, date: string) {
  return prisma.$transaction(async (tx) => {
    const key = { school_id_statement_date: { school_id: actor.schoolId, statement_date: new Date(date) } };
    const before = await tx.fee_reconciliations.findUnique({ where: key });
    if (!before) throw new StudentError(404, "No bank amount saved for this date");
    await tx.fee_reconciliations.delete({ where: key });
    await createAuditLog(tx, actor, {
      action: "DELETE",
      module: "Fee Management",
      description: `Cleared the bank statement amount for ${date}`,
      entity_type: "fee_reconciliations",
      old_values: { bank_amount: before.bank_amount.toFixed(2) },
    });
    return { date };
  });
}
