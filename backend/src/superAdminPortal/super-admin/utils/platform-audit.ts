import { Prisma } from "@prisma/client";
import type { SuperAdminActor } from "../services/auth.service";
export async function createPlatformAudit(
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
