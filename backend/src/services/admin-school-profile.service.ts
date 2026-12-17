// Admin > School Profile
//   school information -> schools
//   board              -> schools.education_board_id (master_values, category EDUCATION_BOARD)
//   logo               -> schools.logo_file_id
//   signature / stamp / letterhead -> system_settings.*_file_id
// Uploaded files are stored in file_assets.

import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { createAuditLog } from "./audit-log.service";
import type { CommunicationActor } from "./notification.service";

import {
  BRANDING_KINDS,
  BRANDING_RULES,
  type BrandingKind,
  type UpdateSchoolProfileInput,
  type UploadBrandingInput,
} from "../validations/admin/admin-school-profile.validation";

const MODULE = "School Profile";

// The shared AWS database is far away: allow more than Prisma's 5s default.
const TX_OPTIONS = { timeout: 30000, maxWait: 10000 };

const SETTINGS_COLUMN = {
  signature: "signature_file_id",
  stamp: "stamp_file_id",
  letterhead: "letterhead_file_id",
} as const;

const fileSelect = { id: true, file_name: true, mime_type: true, file_size: true } as const;

async function getBoards() {
  return prisma.master_values.findMany({
    where: { is_active: true, category: { code: "EDUCATION_BOARD", is_active: true } },
    select: { id: true, name: true },
    orderBy: [{ sort_order: "asc" }, { name: "asc" }],
  });
}

// ==========================================
// GET /api/admin/school-profile
// ==========================================

export async function getSchoolProfile(schoolId: string) {
  const [school, settings, boards] = await Promise.all([
    prisma.schools.findUnique({
      where: { id: schoolId },
      select: {
        id: true,
        school_code: true,
        name: true,
        legal_name: true,
        email: true,
        phone: true,
        website: true,
        address: true,
        city: true,
        state: true,
        postal_code: true,
        country: true,
        affiliation_number: true,
        education_board_id: true,
        education_board: { select: { name: true } },
        status: true,
        updated_at: true,
        file_assets_schools_logo_file_idTofile_assets: { select: fileSelect },
      },
    }),
    prisma.system_settings.findUnique({
      where: { school_id: schoolId },
      select: {
        signature_file: { select: fileSelect },
        stamp_file: { select: fileSelect },
        letterhead_file: { select: fileSelect },
      },
    }),
    getBoards(),
  ]);

  if (!school) throw new StudentError(404, "School not found");

  const { file_assets_schools_logo_file_idTofile_assets: logo, education_board, ...profile } = school;

  return {
    profile: { ...profile, education_board_name: education_board?.name ?? null },
    branding: {
      logo: logo ?? null,
      signature: settings?.signature_file ?? null,
      stamp: settings?.stamp_file ?? null,
      letterhead: settings?.letterhead_file ?? null,
    },
    boards,
    // what the upload boxes accept, so the page does not hardcode it
    branding_rules: Object.fromEntries(
      BRANDING_KINDS.map((kind) => [
        kind,
        { max_bytes: BRANDING_RULES[kind].maxBytes, mime_types: BRANDING_RULES[kind].mimes },
      ])
    ),
  };
}

// ==========================================
// PATCH /api/admin/school-profile
// ==========================================
// school_code is not editable here: it is what users type to log in.

export async function updateSchoolProfile(actor: CommunicationActor, data: UpdateSchoolProfileInput) {
  const schoolId = actor.schoolId;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.schools.findUnique({ where: { id: schoolId } });
    if (!existing) throw new StudentError(404, "School not found");

    if (data.education_board_id) {
      const board = await tx.master_values.findFirst({
        where: {
          id: data.education_board_id,
          is_active: true,
          category: { code: "EDUCATION_BOARD" },
        },
        select: { id: true },
      });
      if (!board) throw new StudentError(400, "Select a valid board");
    }

    await tx.schools.update({
      where: { id: schoolId },
      data: { ...data, updated_at: new Date() },
    });

    const changed = Object.fromEntries(
      Object.entries(data).filter(
        ([key, value]) => value !== undefined && existing[key as keyof typeof existing] !== value
      )
    );

    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: "Updated school profile",
      entity_type: "schools",
      entity_id: schoolId,
      old_values: Object.fromEntries(
        Object.keys(changed).map((key) => [key, existing[key as keyof typeof existing]])
      ),
      new_values: changed,
    });
  }, TX_OPTIONS);

  return getSchoolProfile(schoolId);
}

// ==========================================
// Branding files
// ==========================================

function decodeFile(kind: BrandingKind, dataUrl: string) {
  const rule = BRANDING_RULES[kind];
  const match = /^data:([a-z]+\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl);
  if (!match) throw new StudentError(400, "The file could not be read");

  const mime = match[1]!.toLowerCase();
  if (!rule.mimes.includes(mime)) {
    throw new StudentError(400, `${rule.label}: this file type is not allowed`);
  }

  const data = Buffer.from(match[2]!, "base64");
  if (data.length === 0) throw new StudentError(400, "The file is empty");
  if (data.length > rule.maxBytes) {
    throw new StudentError(400, `${rule.label} must be ${rule.maxBytes / (1024 * 1024)} MB or smaller`);
  }

  // The content must really be the type it claims to be
  const valid =
    (mime === "image/jpeg" && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) ||
    (mime === "image/png" && data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) ||
    (mime === "image/webp" &&
      data.subarray(0, 4).toString("ascii") === "RIFF" &&
      data.subarray(8, 12).toString("ascii") === "WEBP") ||
    (mime === "application/pdf" && data.subarray(0, 5).toString("ascii") === "%PDF-");

  if (!valid) throw new StudentError(400, `${rule.label}: the file content does not match its type`);

  return { mime, data };
}

function safeFileName(name: string) {
  return name.replace(/[^\w.\- ]+/g, "_").slice(0, 200) || "file";
}

async function currentFileId(tx: Prisma.TransactionClient, schoolId: string, kind: BrandingKind) {
  if (kind === "logo") {
    const school = await tx.schools.findUnique({ where: { id: schoolId }, select: { logo_file_id: true } });
    return school?.logo_file_id ?? null;
  }
  const settings = await tx.system_settings.findUnique({
    where: { school_id: schoolId },
    select: { signature_file_id: true, stamp_file_id: true, letterhead_file_id: true },
  });
  return settings?.[SETTINGS_COLUMN[kind]] ?? null;
}

async function linkFile(
  tx: Prisma.TransactionClient,
  schoolId: string,
  kind: BrandingKind,
  fileId: string | null
) {
  if (kind === "logo") {
    await tx.schools.update({ where: { id: schoolId }, data: { logo_file_id: fileId, updated_at: new Date() } });
    return;
  }
  const column = SETTINGS_COLUMN[kind];
  await tx.system_settings.upsert({
    where: { school_id: schoolId },
    create: { school_id: schoolId, [column]: fileId },
    update: { [column]: fileId, updated_at: new Date() },
  });
}

// The replaced file is removed afterwards; if anything else still uses it, it stays.
async function removeOldFile(schoolId: string, fileId: string | null) {
  if (!fileId) return;
  try {
    await prisma.file_assets.deleteMany({ where: { id: fileId, school_id: schoolId } });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003")) {
      console.error("Could not remove old branding file:", error);
    }
  }
}

// PUT /api/admin/school-profile/branding/:kind   { file_name, data_url }
export async function uploadBrandingFile(
  actor: CommunicationActor,
  kind: BrandingKind,
  input: UploadBrandingInput
) {
  const schoolId = actor.schoolId;
  const { mime, data } = decodeFile(kind, input.data_url);

  const oldFileId = await prisma.$transaction(async (tx) => {
    const previous = await currentFileId(tx, schoolId, kind);

    const file = await tx.file_assets.create({
      data: {
        school_id: schoolId,
        uploaded_by_user_id: actor.userId,
        file_name: safeFileName(input.file_name),
        mime_type: mime,
        file_size: data.length,
        file_data: data,
      },
      select: { id: true },
    });

    await linkFile(tx, schoolId, kind, file.id);

    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: `Uploaded ${BRANDING_RULES[kind].label.toLowerCase()}`,
      entity_type: "schools",
      entity_id: schoolId,
    });

    return previous;
  }, TX_OPTIONS);

  await removeOldFile(schoolId, oldFileId);

  return getSchoolProfile(schoolId);
}

// DELETE /api/admin/school-profile/branding/:kind
export async function removeBrandingFile(actor: CommunicationActor, kind: BrandingKind) {
  const schoolId = actor.schoolId;

  const oldFileId = await prisma.$transaction(async (tx) => {
    const previous = await currentFileId(tx, schoolId, kind);
    if (!previous) return null;

    await linkFile(tx, schoolId, kind, null);

    await createAuditLog(tx, actor, {
      action: "DELETE",
      module: MODULE,
      description: `Removed ${BRANDING_RULES[kind].label.toLowerCase()}`,
      entity_type: "schools",
      entity_id: schoolId,
    });

    return previous;
  }, TX_OPTIONS);

  await removeOldFile(schoolId, oldFileId);

  return getSchoolProfile(schoolId);
}

// GET /api/school/header
// Name, address and whether a logo exists: shown in the main header for every role.
export async function getSchoolHeader(schoolId: string) {
  const school = await prisma.schools.findUnique({
    where: { id: schoolId },
    select: {
      name: true,
      school_code: true,
      address: true,
      city: true,
      state: true,
      postal_code: true,
      logo_file_id: true,
      updated_at: true,
    },
  });
  if (!school) throw new StudentError(404, "School not found");

  const { logo_file_id, ...rest } = school;
  return { ...rest, has_logo: Boolean(logo_file_id) };
}

// GET /api/admin/school-profile/branding/:kind/file
export async function getBrandingFile(schoolId: string, kind: BrandingKind) {
  const fileId = await currentFileId(prisma, schoolId, kind);
  if (!fileId) throw new StudentError(404, `${BRANDING_RULES[kind].label} not uploaded`);

  const file = await prisma.file_assets.findFirst({
    where: { id: fileId, school_id: schoolId },
    select: { file_name: true, mime_type: true, file_data: true },
  });
  if (!file) throw new StudentError(404, `${BRANDING_RULES[kind].label} not found`);

  return { fileName: file.file_name, mimeType: file.mime_type, data: Buffer.from(file.file_data) };
}
