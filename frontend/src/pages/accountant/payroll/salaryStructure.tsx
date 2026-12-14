import { useState } from "react";
import { createSalaryStructure, getFinanceUser, getPayrollStaff, getSalaryStructure, SALARY_COMPONENTS } from "../../../../api/payrollApi";
import type { PayrollStaff, SalaryComponent } from "../../../../api/payrollApi";
import { money, todayISO } from "../feeFormat";
import { AccountantPageLoader, btn, card, Head, inputCls, RecordsTable, RequestStatus } from "../feesShared";
import { errorMessage, useAccountantData } from "../useAccountantData";

const components = Object.keys(SALARY_COMPONENTS) as SalaryComponent[];

export default function SalaryStructure() {
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState<PayrollStaff>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const staff = useAccountantData(getPayrollStaff, []);
  const user = useAccountantData(getFinanceUser, []);
  const salaryId = edit?.current_salary?.id;
  const structure = useAccountantData(async () => salaryId ? getSalaryStructure(salaryId) : undefined, [salaryId]);
  const admin = user.data?.roles.includes("admin");
  const matches = staff.data?.filter(row => `${row.name} ${row.staff_code}`.toLowerCase().includes(search.trim().toLowerCase()));

  if (staff.initialLoading || user.initialLoading) return <AccountantPageLoader label="Loading salary structures" />;

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Salary Structure" sub="Current salary and deductions for active staff." />
    <input className={inputCls} aria-label="Search staff" placeholder="Search staff" value={search} onChange={event => setSearch(event.target.value)} />
    <RequestStatus {...staff} />
    {user.error && <RequestStatus {...user} />}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {matches && <RecordsTable columns={["Staff", "Designation", "Effective from", "Gross", "Deductions", "Net", "Action"]} rows={matches.map(row => {
      const salary = row.current_salary;
      return { id: row.id, cells: [`${row.name} · ${row.staff_code}`, row.designation ?? "—", salary?.effective_from ?? "—",
        salary ? money(salary.gross_salary) : "—", salary ? money(salary.total_deductions) : "—", salary ? money(salary.net_salary) : "—",
        admin && <button className={btn} disabled={busy} onClick={() => { setEdit(row); setError(""); setNotice(""); }}>
          {salary ? "Create revision" : "Set salary"}
        </button>] };
    })} />}
    {edit && salaryId && <RequestStatus {...structure} />}
    {edit && (!salaryId || structure.data) && <form key={edit.id} className={card + " flex flex-wrap items-end gap-4 p-4"} onSubmit={async event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const values = Object.fromEntries(components.map(key => [key, String(fields.get(key)) || "0"]));
      setBusy(true);
      setError("");
      try {
        await createSalaryStructure({ ...values, staff_id: edit.id, effective_from: String(fields.get("effective_from")) });
        setEdit(undefined);
        setNotice("Salary structure saved.");
        staff.reload();
      } catch (error) {
        setError(errorMessage(error));
      } finally {
        setBusy(false);
      }
    }}>
      <h2 className="w-full font-semibold">{edit.name}</h2>
      <label>Effective from <input className={inputCls} type="date" name="effective_from" defaultValue={todayISO()} required /></label>
      {components.map(key => <label key={key}>{SALARY_COMPONENTS[key]} <input className={inputCls} name={key} type="number" step="0.01"
        min={key === "basic_salary" ? "0.01" : "0"} defaultValue={structure.data?.[key]} required={key === "basic_salary"} /></label>)}
      <button className={btn} disabled={busy}>Save salary structure</button>
      <button type="button" disabled={busy} onClick={() => setEdit(undefined)}>Cancel</button>
    </form>}
  </div>;
}
