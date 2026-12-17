import { useState } from "react";
import { assignFeeStructure, generateInvoice, getFeeAssignments, getFeeStudents, getInvoices } from "../../../api/accountant/accountantApi";
import type { FeeStudent, Invoice } from "../../../api/accountant/accountantApi";
import { getFeeOptions, getFeeStructures } from "../../../api/accountant/feeApi";
import { money, todayISO } from "./feeFormat";
import { btn, card, inputCls, RequestStatus } from "./feesShared";
import { errorMessage, useAccountantData } from "./useAccountantData";

const PERIOD_MONTHS: Record<string, number> = { monthly: 1, quarterly: 3, half_yearly: 6 };

function addMonths(date: string, months: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + months, day)).toISOString().slice(0, 10);
}

function dayBefore(date: string) {
  return new Date(Date.parse(date) - 86400000).toISOString().slice(0, 10);
}

function shortDate(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

// The same periods the server bills: cycle 1 is the first period of the academic year
function billingPeriods(yearStart: string, yearEnd: string, frequency: string) {
  const months = PERIOD_MONTHS[frequency];
  if (!months) return [{ cycle: 1, start: yearStart, end: yearEnd }];
  const periods = [];
  for (let cycle = 1; ; cycle++) {
    const start = addMonths(yearStart, (cycle - 1) * months);
    if (start > yearEnd) break;
    const end = dayBefore(addMonths(yearStart, cycle * months));
    periods.push({ cycle, start, end: end > yearEnd ? yearEnd : end });
  }
  return periods;
}

export default function InvoiceGeneration({ onCreated }: { onCreated: (invoice: Invoice) => void }) {
  const [search, setSearch] = useState("");
  const [student, setStudent] = useState<FeeStudent>();
  const [structureId, setStructureId] = useState("");
  const [assignmentId, setAssignmentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const options = useAccountantData(getFeeOptions, []);
  const students = useAccountantData(async () => getFeeStudents({ search }), [search]);
  const assignments = useAccountantData(async () => student ?
    (await getFeeAssignments({ student_id: student.id, status: "active" })).assignments : undefined, [student]);
  const structures = useAccountantData(async () => student ?
    (await getFeeStructures({ class_id: student.class.id, status: "active", limit: 100 })).fee_structures : undefined, [student]);
  const structure = structures.data?.find(row => row.id === structureId);
  const available = structures.data?.filter(row => !assignments.data?.some(assignment => assignment.fee_structure_id === row.id));

  const assignment = assignments.data?.find(row => row.id === assignmentId);
  // Bills already made for this assignment: one bill per billing period (the server enforces it too)
  const existing = useAccountantData(async () => assignmentId ?
    (await getInvoices({ assignment_id: assignmentId, limit: 100 })).invoices : undefined, [assignmentId]);
  const billed = new Map((existing.data ?? []).filter(row => row.billing_cycle !== null).map(row => [row.billing_cycle, row.invoice_no]));
  const year = assignment && options.data?.academic_years.find(row => row.id === assignment.fee_structures.academic_year_id);
  const periods = assignment && year ? billingPeriods(year.start_date, year.end_date, assignment.fee_structures.frequency).map(period => ({
    ...period, closed: period.end < assignment.assigned_date.slice(0, 10), billedAs: billed.get(period.cycle),
  })) : [];
  const today = todayISO();
  const open = periods.filter(period => !period.closed && !period.billedAs);
  const defaultCycle = (open.find(period => period.start <= today && today <= period.end) ?? open[0])?.cycle;
  const allBilled = !!assignment && !!existing.data && periods.some(period => !period.closed) && !open.length;

  async function save(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (error) { setError(errorMessage(error)); }
    finally { setBusy(false); }
  }

  return <section className={card + " space-y-4 p-4"}>
    <h2 className="font-semibold">Generate fee bill</h2>
    <label>Find student <input className={inputCls} value={search} disabled={busy} onChange={event => setSearch(event.target.value)} /></label>
    <RequestStatus {...students} />
    {students.data && <label className="block">Student <select className={inputCls} value={student?.id ?? ""} disabled={busy} onChange={event => {
      setStudent(students.data?.find(row => row.id === event.target.value)); setStructureId(""); setAssignmentId(""); setError("");
    }}>
      <option value="">Select student</option>
      {student && !students.data.some(row => row.id === student.id) && <option value={student.id}>{student.name} · {student.admission_no}</option>}
      {students.data.map(row => <option key={row.id} value={row.id}>{row.name} · {row.admission_no}</option>)}
    </select></label>}
    {student && <>
      <RequestStatus {...assignments} />
      <RequestStatus {...structures} />
      {assignments.data?.length ? <form className="flex flex-wrap gap-3" onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const dueDate = String(fields.get("due_date") ?? "").trim();
        const cycle = Number(fields.get("cycle"));
        if (!dueDate) { setError("Due date is required."); return; }
        const already = billed.get(cycle);
        if (already) { setError(`A bill for this period already exists: ${already}.`); return; }
        void save(async () => {
          try {
            const result = await generateInvoice({
              assignment_id: String(fields.get("assignment_id")), billing_cycle: cycle, due_date: dueDate,
            });
            onCreated(result);
          } finally {
            // Someone else may have billed the period meanwhile; refresh what is billed
            existing.reload();
          }
        });
      }}>
        <label>Fee assignment <select className={inputCls} name="assignment_id" required disabled={busy} value={assignmentId}
          onChange={event => { setAssignmentId(event.target.value); setError(""); }}>
          <option value="">Select assignment</option>
          {assignments.data.map(row => <option key={row.id} value={row.id}>
            {row.fee_structures.name} · {row.fee_structures.academic_years.name} · {money(row.net_amount)}
          </option>)}
        </select></label>
        {assignment && <label>Billing period <select key={`${assignment.id}:${defaultCycle}`} className={inputCls} name="cycle" required
          disabled={busy || !periods.length || !existing.data} defaultValue={defaultCycle}>
          {periods.map(period => <option key={period.cycle} value={period.cycle} disabled={period.closed || !!period.billedAs}>
            {shortDate(period.start)} – {shortDate(period.end)}
            {period.billedAs ? ` (already billed: ${period.billedAs})` : period.closed ? " (before fees were assigned)" : ""}
          </option>)}
        </select></label>}
        {assignment && !year && <RequestStatus {...options} />}
        {assignment && <RequestStatus {...existing} />}
        <label>Due date * <input className={inputCls} type="date" name="due_date" min={today} required disabled={busy} /></label>
        <button className={btn + " finance-action"} disabled={busy || !assignment || !existing.data || defaultCycle === undefined}>Generate bill</button>
        {allBilled && <p role="status" className="w-full rounded-lg border border-amber-200 bg-amber-50 p-2 text-sm text-amber-800">
          Every billing period for this fee assignment already has a bill. Open it from the list below instead of generating a new one.
        </p>}
      </form> : assignments.data && <p>This student has no active fee assignments.</p>}
      {assignments.data && !!available?.length && <form className="space-y-3" onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void save(async () => {
          await assignFeeStructure({ fee_structure_id: structureId, student_ids: [student.id], optional_fee_head_ids: fields.getAll("optional").map(String) });
          setStructureId("");
          assignments.reload();
        });
      }}>
        <label>Assign fee structure <select className={inputCls} value={structureId} disabled={busy} required onChange={event => setStructureId(event.target.value)}>
          <option value="">Select structure</option>
          {available.map(row => <option key={row.id} value={row.id}>{row.name} · {row.academic_years.name}</option>)}
        </select></label>
        {structure && <fieldset key={structure.id} disabled={busy} className="flex flex-wrap gap-3">
          {structure.fee_structure_items.filter(item => item.fee_heads.is_optional).map(item => <label key={item.id}>
            <input type="checkbox" name="optional" value={item.fee_head_id} /> {item.fee_heads.name} · {money(item.amount)}
          </label>)}
        </fieldset>}
        <button className={btn + " finance-action"} disabled={busy || !structure}>Assign fees</button>
      </form>}
    </>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </section>;
}
