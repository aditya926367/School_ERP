export interface AuditLog {
  id: string;
  module: string;
  action: string;
  actor: string;
  description: string;
  createdAt: string;
}
export type AuditLogInput = Pick<
  AuditLog,
  "module" | "action" | "description"
>;