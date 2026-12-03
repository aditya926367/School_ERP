import type {
  SupportTicket,
  TicketForm,
  TicketStatus,
} from "../types/support.types";
import {
  getPreviewSchools,
} from "./schoolPreviewStore";
import {
  addPreviewAuditLog,
} from "./auditLogPreviewStore";
const KEY = "erp_super_admin_support_preview_v1";
export const ticketStatuses: TicketStatus[] = [
  "Open",
  "In Progress",
  "Resolved",
  "Closed",
];
export const ticketPriorities = [
  "Low", "Medium", "High", "Critical",
] as const;
export const ticketCategories = [
  "Technical", "Billing", "Account", "General",
] as const;
export function getPreviewTickets(): SupportTicket[] {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return [];
  const records = JSON.parse(raw);
  if (!Array.isArray(records)) {
    throw new Error("Invalid support preview records.");
  }
  return records as SupportTicket[];
}
function saveTickets(
  records: SupportTicket[],
  action: string,
  description: string
) {
  const previous = sessionStorage.getItem(KEY);
  sessionStorage.setItem(
    KEY,
    JSON.stringify(records)
  );
  try {
    addPreviewAuditLog({
      module: "Support",
      action,
      description,
    });
  } catch (error) {
    if (previous === null) {
      sessionStorage.removeItem(KEY);
    } else {
      sessionStorage.setItem(KEY, previous);
    }
    throw error;
  }
}
export function createPreviewTicket(
  form: TicketForm
): SupportTicket {
  if (!getPreviewSchools().some(
    school => school.id === form.schoolId
  )) {
    throw new Error("Select a valid school.");
  }
  if (
    !form.subject.trim() ||
    form.subject.length > 150 ||
    !form.description.trim() ||
    form.description.length > 3000
  ) {
    throw new Error("Enter a valid subject and description.");
  }
  if (
    !ticketCategories.includes(form.category) ||
    !ticketPriorities.includes(form.priority)
  ) {
    throw new Error("Invalid ticket category or priority.");
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const record: SupportTicket = {
    ...form,
    subject: form.subject.trim(),
    description: form.description.trim(),
    id,
    ticketNumber: "TKT-" + id.slice(0, 8).toUpperCase(),
    status: "Open",
    replies: [],
    createdAt: now,
    updatedAt: now,
  };
  saveTickets(
    [record, ...getPreviewTickets()],
    "Created",
    "Support ticket created: " + record.ticketNumber
  );
  return record;
}
export function updatePreviewTicket(
  id: string,
  status: TicketStatus,
  reply = ""
): SupportTicket {
  const records = getPreviewTickets();
  const previous = records.find(item => item.id === id);
  if (!previous) {
    throw new Error("Ticket not found.");
  }
  if (previous.status === "Closed") {
    throw new Error("Closed tickets cannot be modified.");
  }
  if (!ticketStatuses.includes(status)) {
    throw new Error("Invalid ticket status.");
  }
  const message = reply.trim();
  if (message.length > 2000) {
    throw new Error("Reply exceeds 2000 characters.");
  }
  if (!message && previous.status === status) {
    throw new Error("No changes to save.");
  }
  const now = new Date().toISOString();
  const updated: SupportTicket = {
    ...previous,
    status,
    updatedAt: now,
    replies: message
      ? [
          ...previous.replies,
          {
            id: crypto.randomUUID(),
            message,
            author: "Preview Administrator",
            createdAt: now,
          },
        ]
      : previous.replies,
  };
  saveTickets(
    records.map(item =>
      item.id === id ? updated : item
    ),
    "Updated",
    previous.ticketNumber + ": " +
      previous.status + " -> " + status +
      (message ? "; reply added" : "")
  );
  return updated;
}