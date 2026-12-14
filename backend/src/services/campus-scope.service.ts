import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

export type CampusScopeActor = {
  schoolId: string;
  userId: string;
  roles: string[];
};

type CampusRow = {
  id: string;
  name: string;
  campus_code: string;
  is_main: boolean;
};

// Campuses the signed-in user may pick in the header campus selector.
// Decided on the server from the user's records on every call (the browser's
// saved choice is only checked against this list, never trusted):
//   admin                 -> every campus of the school
//   teacher               -> campus of their active teaching staff record
//   librarian/accountant  -> user campus, else staff campus (as Library does)
//   student               -> campus of their active student record
//   parent                -> campuses of their active children
// Several roles: the union. No match: an empty list (nothing to select).
// Teacher, Library and other pages still scope their data on the server from
// these same records; the selector never widens what an API returns.
export async function getCampusScope(actor: CampusScopeActor) {
  const has = (role: string) => actor.roles.includes(role);
  const schoolWide = has("admin");

  const sources: Prisma.Sql[] = [];

  if (has("teacher")) {
    sources.push(Prisma.sql`
      SELECT sf.campus_id
      FROM school_erp.staff sf
      WHERE sf.school_id = ${actor.schoolId}::uuid
        AND sf.user_id = ${actor.userId}::uuid
        AND sf.staff_type = 'teaching'
        AND sf.status = 'active'
    `);
  }

  if (has("librarian") || has("accountant")) {
    sources.push(Prisma.sql`
      SELECT COALESCE(u.campus_id, sf.campus_id) AS campus_id
      FROM school_erp.users u
      LEFT JOIN school_erp.staff sf
        ON sf.school_id = u.school_id
        AND sf.user_id = u.id
      WHERE u.school_id = ${actor.schoolId}::uuid
        AND u.id = ${actor.userId}::uuid
    `);
  }

  if (has("student")) {
    sources.push(Prisma.sql`
      SELECT st.campus_id
      FROM school_erp.students st
      WHERE st.school_id = ${actor.schoolId}::uuid
        AND st.user_id = ${actor.userId}::uuid
        AND st.status = 'active'
    `);
  }

  if (has("parent")) {
    sources.push(Prisma.sql`
      SELECT st.campus_id
      FROM school_erp.parents_guardians pg
      JOIN school_erp.student_guardians sg
        ON sg.school_id = pg.school_id
        AND sg.guardian_id = pg.id
      JOIN school_erp.students st
        ON st.school_id = sg.school_id
        AND st.id = sg.student_id
      WHERE pg.school_id = ${actor.schoolId}::uuid
        AND pg.user_id = ${actor.userId}::uuid
        AND st.status = 'active'
    `);
  }

  const assigned = sources.length > 0
    ? Prisma.sql`
        c.id IN (
          SELECT a.campus_id
          FROM (${Prisma.join(sources, " UNION ")}) a
          WHERE a.campus_id IS NOT NULL
        )
      `
    : Prisma.sql`FALSE`;

  const campuses = await prisma.$queryRaw<CampusRow[]>(Prisma.sql`
    SELECT
      c.id,
      c.name,
      c.campus_code,
      c.is_main
    FROM school_erp.campuses c
    WHERE c.school_id = ${actor.schoolId}::uuid
      AND ${schoolWide ? Prisma.sql`TRUE` : assigned}
    ORDER BY c.is_main DESC, c.name, c.id
  `);

  const main = campuses.find((campus) => campus.is_main);

  return {
    // "school": every campus (admin); "assigned": the user's own campus(es);
    // "none": no campus is linked to this account.
    scope: schoolWide
      ? "school"
      : campuses.length > 0
        ? "assigned"
        : "none",
    campuses,
    default_campus_id: (main ?? campuses[0])?.id ?? null,
    can_switch: campuses.length > 1,
  };
}
