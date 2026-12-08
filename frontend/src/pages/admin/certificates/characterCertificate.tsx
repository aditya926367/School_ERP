// src/pages/admin/certificates/CharacterCertificate.tsx
import { useRef, useState } from "react";

// ---------- Fake data (replace with backend data later) ----------
const SCHOOL = {
  name: "",
  address: "",
};

type Student = {
  id: string; // admission number
  name: string;
  fatherName: string;
  className: string;
  dob: string; // yyyy-mm-dd
};

const students: Student[] = [];

const conducts = ["Excellent", "Very Good", "Good", "Satisfactory"];

// ---------- Helpers ----------
// Today as yyyy-mm-dd
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// 2026-10-14 -> 14 October 2026
function formatDate(iso: string): string {
  if (!iso) return "";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// Opens a new window with only the given element and prints it
function printElement(
  el: HTMLElement | null,
  orientation: "landscape" | "portrait" = "landscape"
) {
  if (!el) return;

  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    alert("Please allow pop-ups to print");
    return;
  }

  win.document.write(
    `<html><head><title>Print</title>
     <style>@page{size:A4 ${orientation};margin:10mm}body{margin:0;padding:12px;font-family:sans-serif}</style>
     </head><body>${el.innerHTML}</body></html>`
  );
  win.document.close();
  win.focus();
  win.print();
}

// ---------- Certificate sheet ----------
type PaperProps = {
  title: string;
  body: string;
  date: string; // already formatted, for example 14 October 2026
  serial?: string;
};

// Inline styles only, so it prints correctly in a new window
function CertificatePaper({ title, body, date, serial }: PaperProps) {
  const accent = "#27348b";
  const signLine = { borderTop: "1px solid #6b7280", marginTop: 4, paddingTop: 2 };

  return (
    <div
      style={{
        border: `6px double ${accent}`,
        padding: 28,
        background: "#fff",
        color: "#1f2937",
        fontFamily: "Georgia, 'Times New Roman', serif",
        textAlign: "center",
        maxWidth: 820,
        margin: "0 auto 16px",
        boxSizing: "border-box",
        pageBreakAfter: "always",
      }}
    >
      {serial && <div style={{ textAlign: "right", fontSize: 12, color: "#6b7280" }}>No. {serial}</div>}

      <div style={{ fontSize: 26, fontWeight: 700, color: accent, letterSpacing: 1 }}>
        {SCHOOL.name.toUpperCase()}
      </div>
      <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{SCHOOL.address}</div>

      <div style={{ height: 2, background: accent, width: 120, margin: "16px auto" }} />

      <div
        style={{
          fontSize: 30,
          fontWeight: 700,
          letterSpacing: 2,
          textTransform: "uppercase",
          color: accent,
          margin: "8px 0 20px",
        }}
      >
        {title}
      </div>

      <div style={{ fontSize: 17, lineHeight: 1.9, padding: "0 24px", whiteSpace: "pre-wrap" }}>{body}</div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 64,
          padding: "0 24px",
          fontSize: 14,
        }}
      >
        <div>
          <div style={{ fontWeight: 600 }}>{date}</div>
          <div style={signLine}>Date</div>
        </div>
        <div>
          <div style={{ height: 20 }} />
          <div style={{ ...signLine, minWidth: 140 }}>Principal</div>
        </div>
      </div>
    </div>
  );
}

const inputStyle =
  "h-10 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-[#27348b]";
const labelStyle = "mb-1 block text-xs font-semibold uppercase text-gray-500";

export default function CharacterCertificate() {
  const [studentId, setStudentId] = useState("");
  const [conduct, setConduct] = useState(conducts[0]);
  const [purpose, setPurpose] = useState("");
  const [date, setDate] = useState(todayIso());
  const [serialNo, setSerialNo] = useState(8);
  const [message, setMessage] = useState("");

  const printRef = useRef<HTMLDivElement>(null);

  const student = students.find((s) => s.id === studentId) ?? { id: "", name: "", fatherName: "", className: "", dob: "" };
  const serial = "CH" + String(serialNo).padStart(3, "0");

  // Certificate text built from the selected options
  const body =
    `This is to certify that ${student.name}, ward of ${student.fatherName}, ` +
    `is a student of ${SCHOOL.name}, studying in Class ${student.className} ` +
    `(Admission No. ${student.id}).\n\n` +
    `As per school records, the character and conduct of ${student.name} have been ${conduct.toLowerCase()}.` +
    (purpose.trim() ? `\n\nThis certificate is issued ${purpose.trim()}.` : "");

  function handleIssue() {
    if (!student.id) return;
    // Later: save the issued certificate through the backend API here
    setMessage(`Character certificate ${serial} issued to ${student.name}`);
    setSerialNo(serialNo + 1);
  }

  return (
        <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Character Certificate</h1>
        <p className="text-sm text-gray-500">Generate a character certificate for a student</p>
      </div>

      {/* Form card */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelStyle}>Student</label>
            <select
              value={studentId}
              onChange={(e) => {
                setStudentId(e.target.value);
                setMessage("");
              }}
              className={inputStyle}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.className}) - {s.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelStyle}>Conduct</label>
            <select value={conduct} onChange={(e) => setConduct(e.target.value)} className={inputStyle}>
              {conducts.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelStyle}>Purpose (optional)</label>
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. for scholarship application"
              className={inputStyle}
            />
          </div>

          <div>
            <label className={labelStyle}>Issue date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputStyle}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-green-700">{message}</p>

          <div className="flex gap-3">
            <button
              disabled={!student.id}
              onClick={handleIssue}
              className="h-10 rounded-lg border border-[#27348b] px-4 text-sm font-semibold text-[#27348b] hover:bg-[#27348b] hover:text-white"
            >
              Issue Certificate
            </button>
            <button
              disabled={!student.id}
              onClick={() => printElement(printRef.current)}
              className="h-10 rounded-lg bg-[#27348b] px-4 text-sm font-semibold text-white hover:bg-[#1f2a73]"
            >
              Print
            </button>
          </div>
        </div>
      </div>

      {/* Preview */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 shadow-sm">
        <h2 className="mb-3 text-base font-semibold text-gray-900">Preview</h2>

        <div ref={printRef}>
          <CertificatePaper
            title="Character Certificate"
            body={body}
            date={formatDate(date)}
            serial={serial}
          />
        </div>
      </div>
    </div>
  );
}