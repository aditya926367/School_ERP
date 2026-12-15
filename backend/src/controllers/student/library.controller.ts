import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import prisma from "../../lib/prisma";
import { getCommunicationActor } from "../common/notification.controller";
import { requireDashboardStudent } from "../../services/student-dashboard.service";
import { StudentError } from "../../services/student.service";
import { sendSuccess, handleAcademicError } from "../../utils/academic-response";
import { loadSchoolTimeZone, schoolDateString } from "../../services/attendance.service";

export async function myLibrary(req: Request, res: Response) {
  try {
    const page = Number(req.query.page ?? 1);
    if (Object.keys(req.query).some(k => k !== "page") || typeof (req.query.page ?? "1") !== "string" || !Number.isSafeInteger(page) || page < 1 || page > 1000000) throw new StudentError(400, "Invalid page");
    const actor = getCommunicationActor(req);
    const data = await prisma.$transaction(async tx => {
      const student = await requireDashboardStudent(tx, actor, "student");
      const today = schoolDateString(await loadSchoolTimeZone(tx, actor.schoolId));
      const member = await tx.library_members.findFirst({ where: { school_id: actor.schoolId, student_id: student.id, member_type: "student" }, select: { id: true, member_code: true, status: true, borrowing_limit: true } });
      const where = { school_id: actor.schoolId, member_id: member?.id ?? student.id };
      const total = member ? await tx.library_book_issues.count({ where }) : 0;
      const rows = member ? await tx.library_book_issues.findMany({ where, skip: (page - 1) * 20, take: 20, orderBy: [{ issued_on: "desc" }, { id: "desc" }], select: { id: true, issued_on: true, due_date: true, returned_on: true, status: true, renewal_count: true, library_book_copies: { select: { barcode: true, library_books: { select: { title: true } } } }, library_book_fines: { select: { id: true, fine_type: true, amount: true, paid_amount: true, waived_amount: true, status: true } } } }) : [];
      return { member: member ? { member_code: member.member_code, status: member.status, borrowing_limit: member.borrowing_limit } : null, school_today: today, pagination: { page, limit: 20, total, totalPages: Math.ceil(total / 20) }, issues: rows.map(r => ({ id: r.id, title: r.library_book_copies.library_books.title, barcode: r.library_book_copies.barcode, issued_on: r.issued_on.toISOString().slice(0,10), due_date: r.due_date.toISOString().slice(0,10), returned_on: r.returned_on?.toISOString().slice(0,10) ?? null, status: r.status, renewal_count: r.renewal_count, overdue: r.status === "issued" && !r.returned_on && r.due_date.toISOString().slice(0,10) < today, fines: r.library_book_fines.map(f => ({ id: f.id, fine_type: f.fine_type, status: f.status, amount: f.amount.toFixed(2), paid_amount: f.paid_amount.toFixed(2), waived_amount: f.waived_amount.toFixed(2), outstanding_amount: Prisma.Decimal.max(0, f.amount.minus(f.paid_amount).minus(f.waived_amount)).toFixed(2) })) })) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 30000 });
    return sendSuccess(res, 200, "Student library retrieved", data);
  } catch (error) { return handleAcademicError(res, error); }
}
