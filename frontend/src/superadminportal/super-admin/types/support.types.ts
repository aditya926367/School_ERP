export type TicketStatus =
  | "Open"
  | "In Progress"
  | "Resolved"
  | "Closed";
export type TicketPriority =
  | "Low"
  | "Medium"
  | "High"
  | "Critical";
export type TicketCategory =
  | "Technical"
  | "Billing"
  | "Account"
  | "General";
export interface TicketReply {
  id: string;
  message: string;
  author: string;
  createdAt: string;
}
export interface SupportTicket {
  id: string;
  ticketNumber: string;
  schoolId: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  replies: TicketReply[];
  createdAt: string;
  updatedAt: string;
}
export type TicketForm = Pick<
  SupportTicket,
  "schoolId" | "subject" | "description" |
  "category" | "priority"
>;