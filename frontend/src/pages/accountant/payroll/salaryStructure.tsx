import DotsLoader from "../../../components/common/DotsLoader";
import { useState } from "react";
import { Banknote, CircleMinus, Search, Users, Wallet, WalletCards } from "lucide-react";
import { createSalaryStructure, getFinanceUser, getPayrollStaff, getSalaryStructure, SALARY_COMPONENTS } from "../../../../api/accountant/payrollApi";
import type { PayrollStaff, SalaryComponent } from "../../../../api/accountant/payrollApi";
import { money, todayISO } from "../feeFormat";
import { AccountantPageLoader, btn, card, inputCls, RequestStatus } from "../feesShared";
import { errorMessage, useAccountantData } from "../useAccountantData";

const components = Object.keys(SALARY_COMPONENTS) as SalaryComponent[];
const isDeduction = (key: SalaryComponent) => key.endsWith("_deduction") || key === "professional_tax";

function SalaryOverview({ staff }: { staff: PayrollStaff[] }) {
  const salaries = staff.flatMap(row => row.current_salary ? [row.current_salary] : []);
  const total = (key: "gross_salary" | "total_deductions" | "net_salary") =>
    money(salaries.reduce((sum, salary) => sum + Math.round(Number(salary[key]) * 100), 0) / 100);
  const cards = [
    { label: "Staff with salary", value: `${salaries.length} / ${staff.length}`, Icon: Users, color: "border-blue-700 bg-blue-50 text-blue-900" },
    { label: "Gross salary", value: total("gross_salary"), Icon: Banknote, color: "border-violet-700 bg-violet-50 text-violet-900" },
    { label: "Deductions", value: total("total_deductions"), Icon: CircleMinus, color: "border-rose-700 bg-rose-50 text-rose-900" },
    { label: "Net salary", value: total("net_salary"), Icon: Wallet, color: "border-emerald-700 bg-emerald-50 text-emerald-900" },
  ];
  return <dl aria-label="Current salaries for all active staff" className="grid grid-flow-col auto-cols-[minmax(max-content,1fr)] gap-4 overflow-x-auto pb-2">
    {cards.map(({ label, value, Icon, color }) => (
      <div key={label} className={`rounded-xl border p-5 shadow-sm ${color}`}>
        <dt className="flex items-center gap-2 text-sm font-medium">
          <span className="rounded-lg bg-white/80 p-2"><Icon size={18} aria-hidden="true" /></span>
          {label}
        </dt>
        <dd className="mt-3 text-2xl font-bold tabular-nums">{value}</dd>
      </div>
    ))}
  </dl>;
}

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

  return <div className="min-h-screen min-w-0 space-y-5 bg-slate-50 p-3 sm:p-6">
    <header className="flex items-center gap-4">
      <span className="rounded-2xl bg-indigo-100 p-3 text-indigo-800"><WalletCards size={28} aria-hidden="true" /></span>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Salary Structure</h1>
        <p className="mt-1 text-sm text-slate-600">Current salary and deductions for all active staff.</p>
      </div>
    </header>
    {staff.data && <SalaryOverview staff={staff.data} />}
    <RequestStatus {...staff} />
    {user.error && <RequestStatus {...user} />}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-900">{notice}</p>}
    {matches && <section className={card + " overflow-hidden"}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">Staff salaries
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs text-indigo-800">{matches.length}</span>
        </h2>
        <label className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-3 text-slate-400" size={16} aria-hidden="true" />
          <input type="search" className={inputCls + " w-full pl-9 focus:ring-2 focus:ring-indigo-100"} aria-label="Search staff" placeholder="Search by name or staff code" value={search} onChange={event => setSearch(event.target.value)} />
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-left text-sm text-slate-700">
          <thead className="bg-indigo-50 text-xs text-indigo-900">
            <tr>{["Staff", "Designation", "Effective from", "Gross", "Deductions", "Net", ...(admin ? ["Action"] : [])].map((title, index) =>
              <th key={title} scope="col" className={`px-4 py-3 ${index >= 3 && index <= 5 ? "text-right" : ""} ${title === "Action" ? "sticky right-0 bg-indigo-50 shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)]" : ""}`}>{title}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {matches.map(row => {
              const salary = row.current_salary;
              return <tr key={row.id} className="hover:bg-slate-50">
                <th scope="row" className="px-4 py-4 font-semibold text-slate-900">
                  {row.name}<span className="mt-1 block text-xs font-normal text-slate-500">{row.staff_code}</span>
                </th>
                <td className="px-4">{row.designation ?? "—"}</td>
                <td className="px-4">{salary?.effective_from ?? <span className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">Not set</span>}</td>
                <td className="px-4 text-right font-medium text-violet-800">{salary ? money(salary.gross_salary) : "—"}</td>
                <td className="px-4 text-right text-rose-800">{salary ? money(salary.total_deductions) : "—"}</td>
                <td className="px-4 text-right">{salary ? <span className="rounded-lg bg-emerald-50 px-2 py-1.5 font-bold text-emerald-900">{money(salary.net_salary)}</span> : "—"}</td>
                {/* Pinned so the button stays visible while the table scrolls */}
                {admin && <td className="sticky right-0 bg-white px-4 shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)]"><button className={btn} disabled={busy} onClick={() => { setEdit(row); setError(""); setNotice(""); }}>
                  {salary ? "Create revision" : "Set salary"}
                </button></td>}
              </tr>;
            })}
            {!matches.length && <tr><td colSpan={admin ? 7 : 6} className="p-8 text-center text-slate-500">No staff found.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>}
    {edit && salaryId && <RequestStatus {...structure} />}
    {edit && (!salaryId || structure.data) && <form key={edit.id} className={card + " space-y-5 p-5 text-sm font-medium text-slate-700"} onSubmit={async event => {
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-indigo-950">{salaryId ? "Revise salary" : "Set salary"}</h2>
          <p>{edit.name} · {edit.staff_code}</p>
        </div>
        <label>Effective from
          <input autoFocus className={inputCls + " mt-1 block focus:ring-2 focus:ring-indigo-100"} type="date" name="effective_from" defaultValue={todayISO()} required />
        </label>
      </div>
      {[
        { title: "Earnings (₹)", deduction: false, color: "border-emerald-200 bg-emerald-50 text-emerald-900" },
        { title: "Deductions (₹)", deduction: true, color: "border-rose-200 bg-rose-50 text-rose-900" },
      ].map(({ title, deduction, color }) => (
        <fieldset key={title} className={`min-w-0 rounded-xl border p-4 ${color}`}>
          <legend className="rounded-lg bg-white px-2 py-1 font-semibold">{title}</legend>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {components.filter(key => isDeduction(key) === deduction).map(key => (
              <label key={key} className="flex min-w-0 flex-col justify-end gap-2">{SALARY_COMPONENTS[key]}
                <input className={inputCls + " w-full text-slate-900 focus:ring-2 focus:ring-indigo-100"} name={key} type="number" step="0.01"
                  min={key === "basic_salary" ? "0.01" : "0"} defaultValue={structure.data?.[key]} required={key === "basic_salary"} />
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 hover:bg-slate-50" disabled={busy} onClick={() => setEdit(undefined)}>Cancel</button>
        <button className={btn} disabled={busy}>{busy ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : "Save salary structure"}</button>
      </div>
    </form>}
  </div>;
}
