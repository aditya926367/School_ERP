import type {
  AuditLog,
  AuditLogInput,
} from "../types/auditLog.types";
import {
  getPreviewSubscriptions,
} from "./subscriptionPreviewStore";
import {
  getPreviewPayments,
} from "./paymentPreviewStore";
import {
  getRenewalHistory,
} from "./renewalPreviewStore";
const KEY = "erp_super_admin_audit_preview_v1";
function readLocalLogs(): AuditLog[] {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return [];
  const records = JSON.parse(raw);
  if (!Array.isArray(records)) {
    throw new Error("Invalid audit preview records.");
  }
  return records as AuditLog[];
}
export function addPreviewAuditLog(
  input: AuditLogInput
): void {
  const records = readLocalLogs();
  const record: AuditLog = {
    ...input,
    id: crypto.randomUUID(),
    actor: "Preview Administrator",
    createdAt: new Date().toISOString(),
  };
  sessionStorage.setItem(
    KEY,
    JSON.stringify([record, ...records])
  );
}
export function getPreviewAuditLogs(): AuditLog[] {
  const records = readLocalLogs();
  const subscriptions = getPreviewSubscriptions();
  const renewals = getRenewalHistory();
  const renewalIds = new Set(
    renewals.map(item => item.id)
  );
  for (const item of subscriptions) {
    if (!renewalIds.has(item.id)) {
      records.push({
        id: "subscription-created-" + item.id,
        module: "Subscriptions",
        action: "Created",
        actor: "Not recorded",
        description:
          "Subscription assigned: " + item.planName +
          " (School ID: " + item.schoolId + ")",
        createdAt: item.createdAt,
      });
    }
    if (item.cancelledAt) {
      records.push({
        id: "subscription-cancelled-" + item.id,
        module: "Subscriptions",
        action: "Cancelled",
        actor: "Not recorded",
        description:
          "Subscription cancelled: " + item.planName,
        createdAt: item.cancelledAt,
      });
    }
  }
  for (const item of getPreviewPayments()) {
    records.push({
      id: "payment-" + item.id,
      module: "Payments",
      action: "Recorded",
      actor: "Not recorded",
      description:
        "Preview payment recorded: " + item.receiptNumber,
      createdAt: item.createdAt,
    });
  }
  for (const item of renewals) {
    records.push({
      id: "renewal-" + item.id,
      module: "Renewals",
      action: "Created",
      actor: "Not recorded",
      description:
        "Subscription renewed: " + item.planName,
      createdAt: item.renewedAt,
    });
  }
  return records.sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt)
  );
}