// ======================================================================
// Fee structure amount changes with admin approval
//   Table: fee_structure_edit_requests (+ fee_structure_items for the amounts)
//
//   1. Accountant asks to change a structure's amounts (with a reason).
//      Every active admin of the school gets a notification.
//   2. An admin approves or rejects. The accountant gets a notification.
//   3. Approved: the accountant may change the amounts ONCE, within 7 days.
//      Saving uses up the approval (status "used", old/new amounts kept).
//   Admins change amounts directly; they never need a request.
//
//   Existing bills keep their amounts: assignments and invoices copy the amounts
//   when they are created. Only students assigned afterwards get the new ones.
// ======================================================================

import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";

import { StudentError } from "./student.service";
import { createNotification } from "./notification.service";
import type { CommunicationActor } from "./notification.service";
import { createAuditLog } from "./audit-log.service";

import type {
  CreateEditRequestInput,
  DecideEditRequestInput,
  EditRequestQueryInput,
  UpdateAmountsInput,
} from "../validations/accountant/fee-edit-request.validation";

const AUDIT_MODULE = "Fee Management";
const APPROVAL_VALID_DAYS = 7;
const OPEN_STATUSES = ["pending", "approved"];

const isAdmin = (actor: CommunicationActor) => actor.roles.includes("admin");

const requestInclude = {
  fee_structures: {
    select: {
      id: true,
      name: true,
      status: true,
      classes: { select: { id: true, name: true } },
      academic_years: { select: { id: true, name: true } },
    },
  },
  requester: { select: { id: true, full_name: true, username: true } },
  decider: { select: { id: true, full_name: true, username: true } },
} satisfies Prisma.fee_structure_edit_requestsInclude;

type RequestRow = Prisma.fee_structure_edit_requestsGetPayload<{
  include: typeof requestInclude;
}>;

function toRequestDto(row: RequestRow) {
  return {
    id: row.id,
    fee_structure: row.fee_structures,
    reason: row.reason,
    status: row.status,
    requested_by: row.requester,
    requested_at: row.created_at,
    decided_by: row.decider,
    decided_at: row.decided_at,
    decision_note: row.decision_note,
    expires_at: row.expires_at,
    used_at: row.used_at,
    old_amounts: row.old_amounts,
    new_amounts: row.new_amounts,
  };
}

export type FeeEditRequestDto = ReturnType<typeof toRequestDto>;

// Approvals older than 7 days can no longer be used
async function expireOldApprovals(tx: Prisma.TransactionClient, schoolId: string) {
  const now = new Date();
  await tx.fee_structure_edit_requests.updateMany({
    where: { school_id: schoolId, status: "approved", expires_at: { lt: now } },
    data: { status: "expired", updated_at: now },
  });
}

async function requireStructure(tx: Prisma.TransactionClient, schoolId: string, structureId: string) {
  const structure = await tx.fee_structures.findUnique({
    where: { school_id_id: { school_id: schoolId, id: structureId } },
    include: {
      classes: { select: { name: true } },
      academic_years: { select: { name: true, status: true } },
      fee_structure_items: {
        include: { fee_heads: { select: { name: true } } },
      },
    },
  });
  if (!structure) throw new StudentError(404, "Fee structure not found");
  return structure;
}

async function requireRequest(tx: Prisma.TransactionClient, schoolId: string, requestId: string) {
  const row = await tx.fee_structure_edit_requests.findUnique({
    where: { school_id_id: { school_id: schoolId, id: requestId } },
    include: requestInclude,
  });
  if (!row) throw new StudentError(404, "Request not found");
  return row;
}

// Notify every active admin of the school
async function notifyAdmins(
  tx: Prisma.TransactionClient,
  schoolId: string,
  title: string,
  body: string,
  referenceId: string
) {
  const admins = await tx.users.findMany({
    where: {
      school_id: schoolId,
      status: "active",
      user_roles: { some: { roles: { role_code: "admin" } } },
    },
    select: { id: true },
  });
  for (const admin of admins) {
    await createNotification(tx, {
      school_id: schoolId,
      user_id: admin.id,
      title,
      body,
      notification_type: "fee",
      reference_id: referenceId,
    });
  }
}

const structureLabel = (s: { name: string; classes: { name: string }; academic_years: { name: string } }) =>
  `"${s.name}" (Class ${s.classes.name}, ${s.academic_years.name})`;

// ==========================================
// 1. LIST REQUESTS
// ==========================================

export async function getEditRequests(actor: CommunicationActor, filters: EditRequestQueryInput) {
  await prisma.$transaction((tx) => expireOldApprovals(tx, actor.schoolId));

  const rows = await prisma.fee_structure_edit_requests.findMany({
    where: {
      school_id: actor.schoolId,
      status: filters.status,
      fee_structure_id: filters.fee_structure_id,
    },
    include: requestInclude,
    orderBy: [{ created_at: "desc" }, { id: "asc" }],
    take: filters.limit,
  });
  return rows.map(toRequestDto);
}

// ==========================================
// 1b. COUNTS: requests received today / this month (India time), by current status
// ==========================================

export async function getEditRequestSummary(actor: CommunicationActor) {
  await prisma.$transaction((tx) => expireOldApprovals(tx, actor.schoolId));

  const rows = await prisma.$queryRaw<{ period: "today" | "month"; status: string; count: number }[]>(
    Prisma.sql`
      WITH local AS (
        SELECT status, (created_at AT TIME ZONE 'Asia/Kolkata')::date AS day,
               (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date AS today
        FROM school_erp.fee_structure_edit_requests
        WHERE school_id = ${actor.schoolId}::uuid
          AND created_at >= date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'
      )
      SELECT 'month' AS period, status, COUNT(*)::integer AS count FROM local GROUP BY status
      UNION ALL
      SELECT 'today' AS period, status, COUNT(*)::integer AS count FROM local WHERE day = today GROUP BY status
    `
  );

  const empty = () => ({ received: 0, pending: 0, approved: 0, rejected: 0, cancelled: 0 });
  const summary = { today: empty(), month: empty() };
  for (const row of rows) {
    const bucket = summary[row.period];
    bucket.received += row.count;
    // "used" and "expired" were approved first
    const key = row.status === "used" || row.status === "expired" ? "approved" : row.status;
    if (key === "pending" || key === "approved" || key === "rejected" || key === "cancelled") {
      bucket[key] += row.count;
    }
  }
  return summary;
}

// ==========================================
// 2. ACCOUNTANT: ASK TO CHANGE AMOUNTS
// ==========================================

export async function createEditRequest(
  actor: CommunicationActor,
  structureId: string,
  data: CreateEditRequestInput
) {
  if (isAdmin(actor)) {
    throw new StudentError(409, "Admins can change the amounts directly; no request is needed");
  }

  return prisma.$transaction(
    async (tx) => {
      const structure = await requireStructure(tx, actor.schoolId, structureId);
      if (structure.academic_years.status === "completed") {
        throw new StudentError(409, "Academic year is completed");
      }

      await expireOldApprovals(tx, actor.schoolId);

      const open = await tx.fee_structure_edit_requests.findFirst({
        where: {
          school_id: actor.schoolId,
          fee_structure_id: structureId,
          status: { in: OPEN_STATUSES },
        },
        select: { status: true },
      });
      if (open) {
        throw new StudentError(
          409,
          open.status === "approved"
            ? "This change is already approved. You can edit the amounts now."
            : "A request for this fee structure is already waiting for the admin"
        );
      }

      const created = await tx.fee_structure_edit_requests.create({
        data: {
          school_id: actor.schoolId,
          fee_structure_id: structureId,
          requested_by_user_id: actor.userId,
          reason: data.reason,
        },
        include: requestInclude,
      });

      const who = created.requester.full_name || created.requester.username;
      await notifyAdmins(
        tx,
        actor.schoolId,
        "Fee amount change request",
        `${who} asks to change the amounts of fee structure ${structureLabel(structure)}. Reason: ${data.reason}`,
        created.id
      );

      await createAuditLog(tx, actor, {
        action: "CREATE",
        module: AUDIT_MODULE,
        description: `Requested amount change for fee structure ${structureLabel(structure)}`,
        entity_type: "fee_structure_edit_requests",
        entity_id: created.id,
        new_values: { fee_structure_id: structureId, reason: data.reason },
      });

      return toRequestDto(created);
    },
    { isolationLevel: "Serializable" }
  );
}

// ==========================================
// 3. ACCOUNTANT: CANCEL OWN REQUEST
// ==========================================

export async function cancelEditRequest(actor: CommunicationActor, requestId: string) {
  return prisma.$transaction(
    async (tx) => {
      const row = await requireRequest(tx, actor.schoolId, requestId);
      if (row.requested_by_user_id !== actor.userId) {
        throw new StudentError(403, "Only the person who sent the request can cancel it");
      }
      if (!OPEN_STATUSES.includes(row.status)) {
        throw new StudentError(409, `This request is already ${row.status}`);
      }

      const now = new Date();
      const updated = await tx.fee_structure_edit_requests.update({
        where: { school_id_id: { school_id: actor.schoolId, id: requestId } },
        data: { status: "cancelled", updated_at: now },
        include: requestInclude,
      });

      await createAuditLog(tx, actor, {
        action: "UPDATE",
        module: AUDIT_MODULE,
        description: `Cancelled amount change request for fee structure "${row.fee_structures.name}"`,
        entity_type: "fee_structure_edit_requests",
        entity_id: requestId,
      });

      return toRequestDto(updated);
    },
    { isolationLevel: "Serializable" }
  );
}

// ==========================================
// 4. ADMIN: APPROVE / REJECT
// ==========================================

export async function decideEditRequest(
  actor: CommunicationActor,
  requestId: string,
  data: DecideEditRequestInput
) {
  if (!isAdmin(actor)) {
    throw new StudentError(403, "Only an admin can approve or reject");
  }

  return prisma.$transaction(
    async (tx) => {
      const row = await requireRequest(tx, actor.schoolId, requestId);
      if (row.status !== "pending") {
        throw new StudentError(409, `This request is already ${row.status}`);
      }

      const now = new Date();
      const approved = data.decision === "approve";
      const updated = await tx.fee_structure_edit_requests.update({
        where: { school_id_id: { school_id: actor.schoolId, id: requestId } },
        data: {
          status: approved ? "approved" : "rejected",
          decided_by_user_id: actor.userId,
          decided_at: now,
          decision_note: data.note ?? null,
          expires_at: approved ? new Date(now.getTime() + APPROVAL_VALID_DAYS * 86400000) : null,
          updated_at: now,
        },
        include: requestInclude,
      });

      const label = `"${row.fee_structures.name}" (Class ${row.fee_structures.classes.name})`;
      await createNotification(tx, {
        school_id: actor.schoolId,
        user_id: row.requested_by_user_id,
        title: approved ? "Fee amount change approved" : "Fee amount change rejected",
        body: approved
          ? `You can now change the amounts of fee structure ${label} once, within ${APPROVAL_VALID_DAYS} days.${data.note ? ` Note: ${data.note}` : ""}`
          : `Your request to change fee structure ${label} was rejected.${data.note ? ` Reason: ${data.note}` : ""}`,
        notification_type: "fee",
        reference_id: requestId,
      });

      await createAuditLog(tx, actor, {
        action: "UPDATE",
        module: AUDIT_MODULE,
        description: `${approved ? "Approved" : "Rejected"} amount change request for fee structure ${label}`,
        entity_type: "fee_structure_edit_requests",
        entity_id: requestId,
        new_values: { decision: data.decision, note: data.note ?? null },
      });

      return toRequestDto(updated);
    },
    { isolationLevel: "Serializable" }
  );
}

// ==========================================
// 5. CHANGE THE AMOUNTS
// ==========================================
// Same fee heads, new amounts. Admin: directly. Accountant: needs an approved,
// unused, unexpired request for this structure, which this uses up.

export async function updateFeeStructureAmounts(
  actor: CommunicationActor,
  structureId: string,
  data: UpdateAmountsInput
) {
  return prisma.$transaction(
    async (tx) => {
      const structure = await requireStructure(tx, actor.schoolId, structureId);
      if (structure.academic_years.status === "completed") {
        throw new StudentError(409, "Academic year is completed");
      }

      // Exactly the structure's fee heads, each once
      const current = new Map(structure.fee_structure_items.map((item) => [item.fee_head_id, item]));
      const sent = new Map(data.items.map((item) => [item.fee_head_id, item.amount]));
      if (sent.size !== data.items.length) {
        throw new StudentError(400, "Duplicate fee heads are not allowed");
      }
      if (sent.size !== current.size || [...sent.keys()].some((id) => !current.has(id))) {
        throw new StudentError(400, "Send an amount for each fee head of this structure (fee heads cannot be added or removed)");
      }

      const total = [...sent.values()].reduce((sum, a) => sum.plus(a), new Prisma.Decimal(0));
      if (total.lessThanOrEqualTo(0)) {
        throw new StudentError(400, "Fee structure total must be greater than zero");
      }

      const oldAmounts = structure.fee_structure_items.map((item) => ({
        fee_head_id: item.fee_head_id,
        fee_head: item.fee_heads.name,
        amount: item.amount.toFixed(2),
      }));
      const newAmounts = structure.fee_structure_items.map((item) => ({
        fee_head_id: item.fee_head_id,
        fee_head: item.fee_heads.name,
        amount: new Prisma.Decimal(sent.get(item.fee_head_id)!).toFixed(2),
      }));

      if (oldAmounts.every((o, i) => o.amount === newAmounts[i].amount)) {
        throw new StudentError(400, "No amount was changed");
      }

      const now = new Date();
      let requestId: string | null = null;

      if (!isAdmin(actor)) {
        // Use up the approval; must still be approved, unused and not expired
        const approval = await tx.fee_structure_edit_requests.findFirst({
          where: {
            school_id: actor.schoolId,
            fee_structure_id: structureId,
            status: "approved",
            used_at: null,
            expires_at: { gt: now },
          },
          select: { id: true, decided_by_user_id: true },
        });
        if (!approval) {
          throw new StudentError(403, "Admin approval is needed to change the amounts. Send a request first.");
        }
        const used = await tx.fee_structure_edit_requests.updateMany({
          where: { id: approval.id, school_id: actor.schoolId, status: "approved", used_at: null },
          data: {
            status: "used",
            used_at: now,
            old_amounts: oldAmounts,
            new_amounts: newAmounts,
            updated_at: now,
          },
        });
        if (used.count !== 1) {
          throw new StudentError(409, "This approval was already used. Send a new request.");
        }
        requestId = approval.id;

        if (approval.decided_by_user_id) {
          await createNotification(tx, {
            school_id: actor.schoolId,
            user_id: approval.decided_by_user_id,
            title: "Fee amounts changed",
            body: `The approved change to fee structure ${structureLabel(structure)} was saved. New total ₹${total.toFixed(2)}.`,
            notification_type: "fee",
            // No reference: notifications allow one per (user, type, reference), and this
            // admin already has the "new request" notification for this request
            reference_id: null,
          });
        }
      }

      for (const item of structure.fee_structure_items) {
        await tx.fee_structure_items.update({
          where: { id: item.id },
          data: { amount: new Prisma.Decimal(sent.get(item.fee_head_id)!) },
        });
      }
      await tx.fee_structures.update({
        where: { school_id_id: { school_id: actor.schoolId, id: structureId } },
        data: { updated_at: now },
      });

      await createAuditLog(tx, actor, {
        action: "UPDATE",
        module: AUDIT_MODULE,
        description: `Changed amounts of fee structure ${structureLabel(structure)}${requestId ? " (admin approved)" : ""}`,
        entity_type: "fee_structures",
        entity_id: structureId,
        old_values: { items: oldAmounts },
        new_values: { items: newAmounts, request_id: requestId },
      });

      return { fee_structure_id: structureId, request_id: requestId, items: newAmounts, total_amount: total.toFixed(2) };
    },
    { isolationLevel: "Serializable", timeout: 30000 }
  );
}
