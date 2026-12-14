import { Prisma } from "@prisma/client";

// Which section + subject pairs a teacher teaches in one academic year.
//
// This is the same rule My Classes, My Students and Results use
// (teacher-portal.service.ts loadAssignments):
//   - section_subject_teachers names the teacher for that exact section, or
//   - there is no section-level row and class_subjects names the teacher
//     for the whole class.
// A section-level row for another teacher therefore takes that section away
// from the class-level teacher. Matching class + subject alone is not enough.
//
// Campus: only classes with no campus, or on the teacher's own campus.

const effectiveTeacherSql = Prisma.sql`
  COALESCE(sst.teacher_staff_id, cs.teacher_staff_id)
`;

function assignmentJoins(schoolId: string, yearId: string) {
  return Prisma.sql`
    FROM school_erp.class_subjects cs
    JOIN school_erp.sections sec
      ON sec.school_id = cs.school_id
      AND sec.class_id = cs.class_id
    JOIN school_erp.classes c
      ON c.school_id = sec.school_id
      AND c.id = sec.class_id
    LEFT JOIN school_erp.section_subject_teachers sst
      ON sst.school_id = cs.school_id
      AND sst.academic_year_id = cs.academic_year_id
      AND sst.section_id = sec.id
      AND sst.subject_id = cs.subject_id
    WHERE cs.school_id = ${schoolId}::uuid
      AND cs.academic_year_id = ${yearId}::uuid
  `;
}

// True when the teacher teaches this subject in this section for the year.
export async function teachesSectionSubject(
  tx: Prisma.TransactionClient,
  params: {
    schoolId: string;
    staffId: string;
    campusId: string | null;
    yearId: string;
    sectionId: string;
    subjectId: string;
  }
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ ok: number }[]>(Prisma.sql`
    SELECT 1 AS ok
    ${assignmentJoins(params.schoolId, params.yearId)}
      AND sec.id = ${params.sectionId}::uuid
      AND cs.subject_id = ${params.subjectId}::uuid
      AND ${effectiveTeacherSql} = ${params.staffId}::uuid
      AND (
        c.campus_id IS NULL
        OR c.campus_id = ${params.campusId}::uuid
      )
    LIMIT 1
  `);

  return rows.length > 0;
}

// All section + subject pairs the teacher teaches in the year.
export async function teacherSectionSubjects(
  tx: Prisma.TransactionClient,
  params: {
    schoolId: string;
    staffId: string;
    campusId: string | null;
    yearId: string;
  }
): Promise<{ section_id: string; subject_id: string }[]> {
  return tx.$queryRaw<{ section_id: string; subject_id: string }[]>(
    Prisma.sql`
      SELECT DISTINCT
        sec.id AS section_id,
        cs.subject_id
      ${assignmentJoins(params.schoolId, params.yearId)}
        AND ${effectiveTeacherSql} = ${params.staffId}::uuid
        AND (
          c.campus_id IS NULL
          OR c.campus_id = ${params.campusId}::uuid
        )
    `
  );
}
