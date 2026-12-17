import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";

import type {
  CreateAcademicTermInput,
  UpdateAcademicTermInput,
} from "../validations/admin/academic-year.validation";

// Terms (table: academic_terms) belong to one academic year.
// Rules: dates inside the year, terms of a year never overlap, name unique per year.

const TX = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };

function toDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function isoDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

async function requireYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string
) {
  const year = await tx.academic_years.findUnique({
    where: { school_id_id: { school_id: schoolId, id: yearId } },
  });

  if (!year) {
    throw new StudentError(404, "Academic year not found");
  }

  return year;
}

async function requireTerm(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  termId: string
) {
  const term = await tx.academic_terms.findFirst({
    where: { school_id: schoolId, academic_year_id: yearId, id: termId },
  });

  if (!term) {
    throw new StudentError(404, "Term not found");
  }

  return term;
}

async function validateTerm(
  tx: Prisma.TransactionClient,
  schoolId: string,
  year: { id: string; name: string; start_date: Date; end_date: Date },
  term: { name: string; start_date: string; end_date: string },
  excludeId?: string
) {
  if (term.end_date <= term.start_date) {
    throw new StudentError(400, "Term end date must be after the start date");
  }

  const yearStart = isoDate(year.start_date);
  const yearEnd = isoDate(year.end_date);

  if (term.start_date < yearStart || term.end_date > yearEnd) {
    throw new StudentError(
      400,
      `Term dates must be within the academic year (${yearStart} to ${yearEnd})`
    );
  }

  const others = await tx.academic_terms.findMany({
    where: {
      school_id: schoolId,
      academic_year_id: year.id,
      ...(excludeId && { id: { not: excludeId } }),
    },
  });

  const sameName = others.find(
    (t) => t.name.trim().toLowerCase() === term.name.trim().toLowerCase()
  );
  if (sameName) {
    throw new StudentError(409, `A term named "${sameName.name}" already exists in ${year.name}`);
  }

  const overlap = others.find(
    (t) => term.start_date <= isoDate(t.end_date) && term.end_date >= isoDate(t.start_date)
  );
  if (overlap) {
    throw new StudentError(
      409,
      `Dates overlap with "${overlap.name}" (${isoDate(overlap.start_date)} to ${isoDate(overlap.end_date)})`
    );
  }
}

// Create a term in an academic year
export async function createAcademicTerm(
  schoolId: string,
  yearId: string,
  data: CreateAcademicTermInput
) {
  return prisma.$transaction(async (tx) => {
    const year = await requireYear(tx, schoolId, yearId);

    await validateTerm(tx, schoolId, year, data);

    return tx.academic_terms.create({
      data: {
        school_id: schoolId,
        academic_year_id: yearId,
        name: data.name,
        start_date: toDate(data.start_date),
        end_date: toDate(data.end_date),
      },
    });
  }, TX);
}

// Update a term (name and/or dates)
export async function updateAcademicTerm(
  schoolId: string,
  yearId: string,
  termId: string,
  data: UpdateAcademicTermInput
) {
  return prisma.$transaction(async (tx) => {
    const year = await requireYear(tx, schoolId, yearId);
    const existing = await requireTerm(tx, schoolId, yearId, termId);

    const merged = {
      name: data.name ?? existing.name,
      start_date: data.start_date ?? isoDate(existing.start_date),
      end_date: data.end_date ?? isoDate(existing.end_date),
    };

    await validateTerm(tx, schoolId, year, merged, termId);

    return tx.academic_terms.update({
      where: { id: termId },
      data: {
        name: merged.name,
        start_date: toDate(merged.start_date),
        end_date: toDate(merged.end_date),
      },
    });
  }, TX);
}

// Delete a term (not allowed while exams use it)
export async function deleteAcademicTerm(
  schoolId: string,
  yearId: string,
  termId: string
) {
  return prisma.$transaction(async (tx) => {
    await requireYear(tx, schoolId, yearId);
    const term = await requireTerm(tx, schoolId, yearId, termId);

    const exams = await tx.exams.count({
      where: { school_id: schoolId, academic_year_id: yearId, academic_term_id: termId },
    });

    if (exams > 0) {
      throw new StudentError(
        409,
        `"${term.name}" is used by ${exams} exam${exams === 1 ? "" : "s"} and cannot be deleted`
      );
    }

    await tx.academic_terms.delete({ where: { id: termId } });

    return { id: termId };
  }, TX);
}
