// Admin > School Profile
// School information is loaded from and saved to the backend
// (/api/admin/school-profile -> schools table). The board list comes from the
// super admin's EDUCATION_BOARD master values. Logo, signature, stamp and
// letterhead are uploaded to the backend (file_assets) as soon as they are chosen.

import { imageToWebp } from "../../utils/imageToWebp";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Globe,
  Image as ImageIcon,
  Lock,
  Mail,
  MapPin,
  PenLine,
  Phone,
  Save,
  School,
  Stamp,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import {
  fetchBrandingFile,
  getSchoolProfile,
  removeBrandingFile,
  updateSchoolProfile,
  uploadBrandingFile,
} from "../../../api/admin/schoolProfileApi";
import type {
  BrandingFile,
  BrandingKind,
  SchoolProfileData,
  SchoolProfileInput,
} from "../../../api/admin/schoolProfileApi";

type SchoolForm = {
  name: string;
  legalName: string;
  boardId: string;
  affiliationNumber: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  website: string;
};

const BRANDING_CARDS: { kind: BrandingKind; title: string; description: string; icon: ReactNode }[] = [
  { kind: "logo", title: "School Logo", description: "Upload your school's official logo", icon: <ImageIcon size={20} /> },
  {
    kind: "signature",
    title: "Authorized Signature",
    description: "Upload the authorized person's signature",
    icon: <PenLine size={20} />,
  },
  { kind: "stamp", title: "School Stamp", description: "Upload your school's official stamp", icon: <Stamp size={20} /> },
  {
    kind: "letterhead",
    title: "Official Letterhead",
    description: "Upload your school's official letterhead",
    icon: <FileText size={20} />,
  },
];

const inputClassName =
  "w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10";

function toForm(data: SchoolProfileData): SchoolForm {
  const p = data.profile;
  return {
    name: p.name,
    legalName: p.legal_name ?? "",
    boardId: p.education_board_id ?? "",
    affiliationNumber: p.affiliation_number ?? "",
    address: p.address ?? "",
    city: p.city ?? "",
    state: p.state ?? "",
    pincode: p.postal_code ?? "",
    phone: p.phone ?? "",
    email: p.email ?? "",
    website: p.website ?? "",
  };
}

function toInput(form: SchoolForm): SchoolProfileInput {
  return {
    name: form.name.trim(),
    legal_name: form.legalName.trim(),
    education_board_id: form.boardId || null,
    affiliation_number: form.affiliationNumber.trim(),
    address: form.address.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    postal_code: form.pincode.trim(),
    phone: form.phone.trim(),
    email: form.email.trim(),
    website: form.website.trim(),
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("The selected file could not be read."));
    reader.onerror = () => reject(new Error("Failed to read the selected file."));
    reader.readAsDataURL(file);
  });
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}

function Field({ label, children, className = "", hint }: { label: string; children: ReactNode; className?: string; hint?: string }) {
  return (
    <div className={className}>
      <label className="mb-2 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function BrandingCard({
  title,
  description,
  icon,
  file,
  previewUrl,
  accept,
  formats,
  maxMb,
  busy,
  onPick,
  onRemove,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  file: BrandingFile | null;
  previewUrl: string | null;
  accept: string;
  formats: string;
  maxMb: number;
  busy: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isPdf = file?.mime_type === "application/pdf";

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = ""; // lets the same file be chosen again
    if (picked) onPick(picked);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleChange}
        aria-label={`Choose ${title.toLowerCase()}`}
      />

      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-lg bg-indigo-600/10 p-2 text-indigo-700">{icon}</div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="flex h-40 w-full flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-3 text-center transition hover:border-indigo-500 hover:bg-indigo-600/5 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:cursor-wait"
        aria-label={file ? `Replace ${title.toLowerCase()}` : `Upload ${title.toLowerCase()}`}
      >
        {busy ? (
          <DotsLoader label="Uploading" />
        ) : file ? (
          isPdf || !previewUrl ? (
            <>
              <FileText size={40} className="text-indigo-700" />
              <span className="mt-2 max-w-full truncate text-xs font-medium text-slate-700">{file.file_name}</span>
              <span className="mt-1 text-xs text-slate-500">Click to replace</span>
            </>
          ) : (
            <>
              <img src={previewUrl} alt={title} className="max-h-28 max-w-full object-contain" />
              <span className="mt-2 max-w-full truncate text-xs text-slate-600">{file.file_name}</span>
            </>
          )
        ) : (
          <>
            <Upload size={28} className="mb-2 text-slate-400" />
            <span className="text-sm font-medium text-slate-700">Click to upload</span>
            <span className="mt-1 text-xs text-slate-500">
              {formats} · Max {maxMb} MB
            </span>
          </>
        )}
      </button>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-indigo-500 px-3 py-2 text-sm font-medium text-indigo-700 transition hover:bg-indigo-600/5 disabled:opacity-60"
        >
          <Upload size={16} />
          {file ? "Replace file" : "Choose file"}
        </button>

        {file ? (
          <button
            type="button"
            onClick={onRemove}
            disabled={busy}
            className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
            aria-label={`Remove ${title.toLowerCase()}`}
          >
            <Trash2 size={16} />
            Remove
          </button>
        ) : null}
      </div>

      {file ? (
        <p className="mt-2 break-all text-xs text-slate-500">
          {Math.max(1, Math.round(file.file_size / 1024))} KB · {file.file_name}
          {isPdf && previewUrl ? (
            <a href={previewUrl} target="_blank" rel="noreferrer" className="ml-2 font-medium text-indigo-700 underline">
              Open PDF
            </a>
          ) : null}
        </p>
      ) : null}
    </section>
  );
}

export default function SchoolProfile() {
  const [data, setData] = useState<SchoolProfileData | null>(null);
  const [form, setForm] = useState<SchoolForm | null>(null);
  const [loadError, setLoadError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [busyKind, setBusyKind] = useState<BrandingKind | null>(null);
  const [previews, setPreviews] = useState<Partial<Record<BrandingKind, { fileId: string; url: string }>>>({});

  // Load the profile once
  useEffect(() => {
    let cancelled = false;
    getSchoolProfile()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setForm(toForm(result));
      })
      .catch((error) => {
        if (!cancelled) setLoadError(errorText(error));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch previews of uploaded files (they need the login token)
  const brandingKey = data
    ? BRANDING_CARDS.map((c) => data.branding[c.kind]?.id ?? "-").join(",")
    : "";

  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    BRANDING_CARDS.forEach(({ kind }) => {
      const file = data.branding[kind];
      if (!file || previews[kind]?.fileId === file.id) return;
      void fetchBrandingFile(kind).then((blob) => {
        if (cancelled || !blob) return;
        const url = URL.createObjectURL(blob);
        setPreviews((current) => {
          const old = current[kind];
          if (old) URL.revokeObjectURL(old.url);
          return { ...current, [kind]: { fileId: file.id, url } };
        });
      });
    });
    return () => {
      cancelled = true;
    };
    // only when the set of uploaded files changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandingKey]);

  // Free the preview URLs when leaving the page
  const previewsRef = useRef(previews);
  useEffect(() => {
    previewsRef.current = previews;
  }, [previews]);
  useEffect(
    () => () => {
      Object.values(previewsRef.current).forEach((p) => p && URL.revokeObjectURL(p.url));
    },
    []
  );

  const updateField = <K extends keyof SchoolForm>(key: K, value: SchoolForm[K]) => {
    setForm((previous) => (previous ? { ...previous, [key]: value } : previous));
    setSuccessMessage("");
  };

  const handleUpload = async (kind: BrandingKind, file: File) => {
    if (!data) return;
    const rule = data.branding_rules[kind];
    const label = BRANDING_CARDS.find((c) => c.kind === kind)?.title ?? "File";

    setErrorMessage("");
    setSuccessMessage("");

    const isPdf = file.type === "application/pdf";
    if (isPdf && !rule.mime_types.includes("application/pdf")) {
      setErrorMessage(`Choose an image for ${label}.`);
      return;
    }
    if (file.size === 0) {
      setErrorMessage("The selected file is empty.");
      return;
    }
    if (isPdf && file.size > rule.max_bytes) {
      setErrorMessage(`${label} must be ${rule.max_bytes / (1024 * 1024)} MB or smaller.`);
      return;
    }

    setBusyKind(kind);
    try {
      const dataUrl = isPdf
        ? await readFileAsDataUrl(file)
        : await imageToWebp(file, rule.max_bytes, kind === "letterhead" ? 3200 : 1600);
      const fileName = isPdf ? file.name : file.name.replace(/\.[^.]+$/, "") + ".webp";
      const result = await uploadBrandingFile(kind, fileName, dataUrl);
      setData(result);
      setSuccessMessage(`${label} uploaded and saved.`);
    } catch (error) {
      setErrorMessage(errorText(error));
    } finally {
      setBusyKind(null);
    }
  };

  const removeUpload = async (kind: BrandingKind) => {
    const label = BRANDING_CARDS.find((c) => c.kind === kind)?.title ?? "File";
    if (!window.confirm(`Remove the ${label.toLowerCase()}?`)) return;

    setErrorMessage("");
    setSuccessMessage("");
    setBusyKind(kind);
    try {
      const result = await removeBrandingFile(kind);
      setData(result);
      setSuccessMessage(`${label} removed.`);
    } catch (error) {
      setErrorMessage(errorText(error));
    } finally {
      setBusyKind(null);
    }
  };

  const saveChanges = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form || isSaving) return;

    setErrorMessage("");
    setSuccessMessage("");

    if (!form.name.trim()) {
      setErrorMessage("School name is required.");
      return;
    }
    if (form.phone.trim() && !/^\d{10}$/.test(form.phone.trim())) {
      setErrorMessage("Contact number must be 10 digits.");
      return;
    }
    if (form.pincode.trim() && !/^\d{6}$/.test(form.pincode.trim())) {
      setErrorMessage("PIN code must be 6 digits.");
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (form.website.trim()) {
      try {
        const url = new URL(form.website.trim());
        if (!["http:", "https:"].includes(url.protocol)) throw new Error("protocol");
      } catch {
        setErrorMessage("Please enter a valid website URL beginning with https:// or http://.");
        return;
      }
    }

    setIsSaving(true);
    try {
      const result = await updateSchoolProfile(toInput(form));
      setData(result);
      setForm(toForm(result));
      setSuccessMessage("School profile saved successfully.");
    } catch (error) {
      setErrorMessage(errorText(error));
    } finally {
      setIsSaving(false);
    }
  };

  if (loadError && !data) {
    return (
      <div className="mx-auto mt-10 max-w-lg rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700" role="alert">
        Could not load the school profile: {loadError}
      </div>
    );
  }

  if (!data || !form) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DotsLoader block size="lg" label="Loading school profile" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl pb-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">School Profile</h1>
        <p className="mt-1 text-sm text-slate-500">Manage your school information and official branding.</p>
      </div>

      {errorMessage ? (
        <div
          className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage("")} className="rounded p-1 hover:bg-red-100" aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      ) : null}

      {successMessage ? (
        <div
          className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          role="status"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            className="rounded p-1 hover:bg-emerald-100"
            aria-label="Dismiss success message"
          >
            <X size={16} />
          </button>
        </div>
      ) : null}

      <form onSubmit={saveChanges} noValidate>
        <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="profile-heading flex items-center gap-3 border-b border-slate-200 px-6 py-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600/10 text-indigo-700">
              <School size={21} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-800">School Information</h2>
              <p className="text-sm text-slate-500">Basic details about your school</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2">
            <Field label="School Name *" className="md:col-span-2">
              <input
                className={inputClassName}
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                maxLength={200}
                required
                autoComplete="organization"
              />
            </Field>

            <Field label="School Code" hint="Used to log in. Only the super admin can change it.">
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-3 text-slate-400" />
                <input className={`${inputClassName} cursor-not-allowed bg-slate-100 pl-9`} value={data.profile.school_code} readOnly />
              </div>
            </Field>

            <Field label="Legal / Registered Name">
              <input
                className={inputClassName}
                value={form.legalName}
                onChange={(e) => updateField("legalName", e.target.value)}
                maxLength={200}
              />
            </Field>

            <Field label="Board / Affiliation">
              <select className={inputClassName} value={form.boardId} onChange={(e) => updateField("boardId", e.target.value)}>
                <option value="">Select Board / Affiliation</option>
                {data.boards.map((board) => (
                  <option key={board.id} value={board.id}>
                    {board.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Affiliation Number">
              <input
                className={inputClassName}
                value={form.affiliationNumber}
                onChange={(e) => updateField("affiliationNumber", e.target.value)}
                maxLength={100}
              />
            </Field>

            <Field label="Address" className="md:col-span-2">
              <div className="relative">
                <MapPin size={16} className="absolute left-3 top-3 text-slate-400" />
                <textarea
                  className={`${inputClassName} resize-y pl-9`}
                  rows={3}
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  maxLength={2000}
                  autoComplete="street-address"
                />
              </div>
            </Field>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 md:col-span-2">
              <Field label="City">
                <input className={inputClassName} value={form.city} onChange={(e) => updateField("city", e.target.value)} maxLength={100} />
              </Field>
              <Field label="State">
                <input className={inputClassName} value={form.state} onChange={(e) => updateField("state", e.target.value)} maxLength={100} />
              </Field>
              <Field label="PIN Code">
                <input
                  className={inputClassName}
                  value={form.pincode}
                  onChange={(e) => updateField("pincode", e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  maxLength={6}
                />
              </Field>
            </div>

            <Field label="Contact Number">
              <div className="relative">
                <Phone size={16} className="absolute left-3 top-3 text-slate-400" />
                <input
                  className={`${inputClassName} pl-9`}
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value.replace(/\D/g, ""))}
                  autoComplete="tel"
                />
              </div>
            </Field>

            <Field label="Email Address">
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-3 text-slate-400" />
                <input
                  className={`${inputClassName} pl-9`}
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  maxLength={254}
                  autoComplete="email"
                />
              </div>
            </Field>

            <Field label="Website" className="md:col-span-2">
              <div className="relative">
                <Globe size={16} className="absolute left-3 top-3 text-slate-400" />
                <input
                  className={`${inputClassName} pl-9`}
                  type="url"
                  value={form.website}
                  onChange={(e) => updateField("website", e.target.value)}
                  placeholder="https://example.com"
                  maxLength={500}
                  autoComplete="url"
                />
              </div>
            </Field>
          </div>

          <div className="flex justify-end border-t border-slate-200 px-6 py-4">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-5 py-2.5 text-sm font-medium text-white transition hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? <DotsLoader size="sm" tone="inherit" decorative /> : <Save size={17} />}
              {isSaving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </section>
      </form>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="profile-heading flex items-center gap-3 border-b border-slate-200 px-6 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600/10 text-indigo-700">
            <ImageIcon size={21} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-800">School Branding</h2>
            <p className="text-sm text-slate-500">
              Upload the official logo, signature, stamp and letterhead. Files are saved as soon as you choose them.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-2">
          {BRANDING_CARDS.map((card) => {
            const rule = data.branding_rules[card.kind];
            const file = data.branding[card.kind];
            const preview = previews[card.kind];
            return (
              <BrandingCard
                key={card.kind}
                title={card.title}
                description={card.description}
                icon={card.icon}
                file={file}
                previewUrl={file && preview?.fileId === file.id ? preview.url : null}
                accept={rule.mime_types.includes("application/pdf") ? "image/*,application/pdf" : "image/*"}
                formats={rule.mime_types.includes("application/pdf") ? "Image (saved as WebP) or PDF" : "Image (saved as WebP)"}
                maxMb={rule.max_bytes / (1024 * 1024)}
                busy={busyKind === card.kind}
                onPick={(picked) => void handleUpload(card.kind, picked)}
                onRemove={() => void removeUpload(card.kind)}
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
