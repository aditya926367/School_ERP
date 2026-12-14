import { useState } from "react";
import { assignFeeStructure, generateInvoice, getFeeAssignments, getFeeStudents } from "../../../api/accountantApi";
import type { FeeStudent, Invoice } from "../../../api/accountantApi";
import { getFeeStructures } from "../../../api/feeApi";
import { money } from "./feeFormat";
import { btn, card, inputCls, RequestStatus } from "./feesShared";
import { errorMessage, useAccountantData } from "./useAccountantData";

export default function InvoiceGeneration({ onCreated }: { onCreated: (invoice: Invoice) => void }) {
  const [search, setSearch] = useState("");
  const [student, setStudent] = useState<FeeStudent>();
  const [structureId, setStructureId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const students = useAccountantData(async () => getFeeStudents({ search }), [search]);
  const assignments = useAccountantData(async () => student ?
    (await getFeeAssignments({ student_id: student.id, status: "active" })).assignments : undefined, [student]);
  const structures = useAccountantData(async () => student ?
    (await getFeeStructures({ class_id: student.class.id, status: "active", limit: 100 })).fee_structures : undefined, [student]);
  const structure = structures.data?.find(row => row.id === structureId);
  const available = structures.data?.filter(row => !assignments.data?.some(assignment => assignment.fee_structure_id === row.id));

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
      setStudent(students.data?.find(row => row.id === event.target.value)); setStructureId(""); setError("");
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
        const dueDate = String(fields.get("due_date"));
        void save(async () => {
          const result = await generateInvoice({
            assignment_id: String(fields.get("assignment_id")), billing_cycle: Number(fields.get("cycle")), due_date: dueDate || undefined,
          });
          onCreated(result);
        });
      }}>
        <label>Fee assignment <select className={inputCls} name="assignment_id" required disabled={busy}>
          <option value="">Select assignment</option>
          {assignments.data.map(row => <option key={row.id} value={row.id}>
            {row.fee_structures.name} · {row.fee_structures.academic_years.name} · {money(row.net_amount)}
          </option>)}
        </select></label>
        <label>Billing cycle <input className={inputCls + " w-20"} name="cycle" type="number" min="1" max="120" defaultValue="1" required disabled={busy} /></label>
        <label>Due date <input className={inputCls} type="date" name="due_date" disabled={busy} /></label>
        <button className={btn} disabled={busy}>Generate bill</button>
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
        <button className={btn} disabled={busy || !structure}>Assign fees</button>
      </form>}
    </>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </section>;
}
