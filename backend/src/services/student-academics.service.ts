import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { requireDashboardStudent } from "./student-dashboard.service";
import { loadSchoolTimeZone, schoolDateString } from "./attendance.service";
import { loadFeatureAccess } from "../utils/feature-access";
import type { CommunicationActor } from "./notification.service";

async function scope(tx: Prisma.TransactionClient, actor: CommunicationActor) {
  const student = await requireDashboardStudent(tx, actor, "student");
  const year = await tx.academic_years.findFirst({
    where: { school_id: actor.schoolId, is_current: true },
    select: { id: true, name: true, start_date: true, end_date: true },
  });
  return { student, year };
}
const transaction = { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, maxWait: 10000, timeout: 30000 };

export async function getMyAttendance(actor: CommunicationActor) {
  return prisma.$transaction(async tx => {
    const { student, year } = await scope(tx, actor);
    const today = schoolDateString(await loadSchoolTimeZone(tx, actor.schoolId));
    const academic_year = year ? { id: year.id, name: year.name, start_date: year.start_date.toISOString().slice(0, 10), end_date: year.end_date.toISOString().slice(0, 10) } : null;
    const records = year ? await tx.student_attendance.findMany({
      where: { school_id: actor.schoolId, student_id: student.id, academic_year_id: year.id,
        attendance_date: { gte: year.start_date, lte: new Date(Math.min(year.end_date.getTime(), Date.parse(today + "T00:00:00Z"))) } },
      select: { attendance_date: true, status: true }, orderBy: { attendance_date: "desc" },
    }) : [];
    return { school_today: today, academic_year, records: records.map(row => ({ date: row.attendance_date.toISOString().slice(0, 10), status: row.status })) };
  }, transaction);
}

export async function getMyClasses(actor: CommunicationActor) {
  if (!actor.roles.includes("student")) throw new StudentError(403, "Student access required");
  const features = await loadFeatureAccess(actor.schoolId, ["TIMETABLE"] as const);
  return prisma.$transaction(async tx => {
    const { student, year } = await scope(tx, actor);
    const enrollment = year ? await tx.student_enrollments.findFirst({
      where: { school_id: actor.schoolId, student_id: student.id, academic_year_id: year.id, status: "active" },
      select: { class_id: true, section_id: true, classes: { select: { name: true } }, sections: { select: { name: true } } },
    }) : null;
    const context = { academic_year: year?.name ?? null, class_name: enrollment?.classes.name ?? null, section_name: enrollment?.sections?.name ?? null, timetable_enabled: features.TIMETABLE };
    if (!year || !enrollment) return { ...context, subjects: [] };
    const rows = await tx.$queryRaw<{ id: string; name: string; code: string; description: string | null; teacher_id: string | null; teacher: string | null }[]>(Prisma.sql`
      SELECT s.id, s.name, s.code, s.description, st.id AS teacher_id,
        NULLIF(CONCAT_WS(' ', st.first_name, st.last_name), '') AS teacher
      FROM school_erp.class_subjects cs
      JOIN school_erp.subjects s ON s.school_id = cs.school_id AND s.id = cs.subject_id
      LEFT JOIN school_erp.section_subject_teachers sst ON sst.school_id = cs.school_id AND sst.academic_year_id = cs.academic_year_id AND sst.class_id = cs.class_id AND sst.subject_id = cs.subject_id AND sst.section_id = ${enrollment.section_id}::uuid
      LEFT JOIN school_erp.staff st ON st.school_id = cs.school_id AND st.id = COALESCE(sst.teacher_staff_id, cs.teacher_staff_id)
      WHERE cs.school_id = ${actor.schoolId}::uuid AND cs.academic_year_id = ${year.id}::uuid AND cs.class_id = ${enrollment.class_id}::uuid
      ORDER BY s.name, s.id
    `);
    const periods = features.TIMETABLE && enrollment.section_id ? await tx.timetable_entries.findMany({
      where: { school_id: actor.schoolId, academic_year_id: year.id, section_id: enrollment.section_id, period_type: { in: ["lecture", "practical"] } },
      select: { subject_id: true, room_no: true },
    }) : null;
    return { ...context, subjects: rows.map(row => {
      const scheduled = periods?.filter(p => p.subject_id === row.id);
      return { ...row, rooms: scheduled ? [...new Set(scheduled.flatMap(p => p.room_no ? [p.room_no] : []))].sort() : [], periods_per_week: scheduled?.length ?? null };
    }) };
  }, transaction);
}
