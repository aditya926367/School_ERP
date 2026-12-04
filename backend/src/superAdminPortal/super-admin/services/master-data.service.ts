import prisma from "../../../lib/prisma";
import { StudentError } from
  "../../../services/student.service";
import { requireActiveSuperAdmin } from
  "./auth.service";
import type { SuperAdminActor } from
  "./auth.service";
export async function getMasterCategories(
  actor: SuperAdminActor
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    return tx.master_categories.findMany({
      where: {
        is_active: true,
      },
      select: {
        id: true,
        code: true,
        name: true,
        values: {
          where: {
            is_active: true,
          },
          select: {
            id: true,
            code: true,
            name: true,
            sort_order: true,
          },
          orderBy: [
            { sort_order: "asc" },
            { code: "asc" },
          ],
        },
      },
      orderBy: {
        code: "asc",
      },
    });
  });
}
export async function getMasterCategoryByCode(
  actor: SuperAdminActor,
  code: string
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    const category =
      await tx.master_categories.findFirst({
        where: {
          code,
          is_active: true,
        },
        select: {
          id: true,
          code: true,
          name: true,
          values: {
            where: {
              is_active: true,
            },
            select: {
              id: true,
              code: true,
              name: true,
              sort_order: true,
            },
            orderBy: [
              { sort_order: "asc" },
              { code: "asc" },
            ],
          },
        },
      });
    if (!category) {
      throw new StudentError(
        404,
        "Master data category not found"
      );
    }
    return category;
  });
}