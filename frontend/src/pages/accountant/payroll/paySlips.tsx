import { Banknote, CircleCheck, Clock3, FileText, Printer, Wallet } from "lucide-react";
import { Badge, panel, Metrics, pageStyle, PayrollHeader, PayrollTable, StaffName } from "./PayrollUI";
import { useState } from "react";
import { getPayslip, getPayslips } from "../../../../api/accountant/payrollApi";
import Pagination from "../../../components/common/Pagination";
import { money } from "../feeFormat";
import { AccountantPageLoader, btn, card, inputCls, LongId, RequestStatus } from "../feesShared";
import { useAccountantData } from "../useAccountantData";

export default function Payslips() {
  const [month, setMonth] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selected, setSelected] = useState("");
  const list = useAccountantData(() => getPayslips(month, search, page, limit), [month, search, page, limit]);
  const document = useAccountantData(async () => selected ? getPayslip(selected) : undefined, [selected]);
  const slip = document.data;
  const pagination = list.data?.pagination;
  if (list.initialLoading) return <AccountantPageLoader label="Loading payslips" />;

  return <div className={pageStyle}>
    <PayrollHeader icon={FileText} title="Payslips" sub="View and print payslips from approved payroll." />
    {selected ? <>
      <button className={btn + " print:hidden"} onClick={() => setSelected("")}>Back to payslips</button>
      <RequestStatus {...document} />
      {slip && <section className={card + " space-y-5 p-5 print:border-0 print:p-0 print:shadow-none"}>
        <div className="rounded-xl border-l-4 border-indigo-700 bg-indigo-50 p-5 text-indigo-950 print:p-2">
        <h2 className="text-xl font-semibold">{slip.school?.name}</h2>
        <p className="mt-1 text-sm text-slate-600">{slip.school?.address}</p>
        </div>
        <h3 className="text-lg font-semibold text-indigo-900">Payslip {slip.payslip_no} · {slip.payroll_month}</h3>
        <p>{slip.staff_name} · {slip.staff_code} · {slip.designation}</p>
        <div className="grid gap-4 lg:grid-cols-2 print:grid-cols-2 [&_td:last-child]:text-right [&_th:last-child]:text-right [&>div:first-child_td:last-child]:text-emerald-800 [&>div:last-child_td:last-child]:text-rose-800">
          <PayrollTable columns={["Earnings", "Amount"]} rows={slip.earnings_breakdown.map(row => ({ id: row.name, cells: [row.name, money(row.amount)] }))} />
          <PayrollTable columns={["Deductions", "Amount"]} rows={slip.deduction_breakdown.map(row => ({ id: row.name, cells: [row.name, money(row.amount)] }))} />
        </div>
        <Metrics items={[
          { label: "Gross pay", value: money(slip.salary.gross_pay), icon: Banknote, tone: "blue" },
          { label: "Net pay", value: money(slip.salary.net_pay), icon: Wallet, tone: "violet" },
          { label: "Paid", value: money(slip.payment.paid_amount), icon: CircleCheck, tone: "green" },
          { label: "Outstanding", value: money(slip.payment.outstanding_amount), icon: Clock3, tone: "rose" },
        ]} />
        <button className={btn + " print:hidden"} onClick={() => window.print()}><Printer className="mr-2 inline" size={16} aria-hidden />Print payslip</button>
      </section>}
    </> : <>
      <div className={panel}>
        <label>Payroll month <input className={inputCls} type="month" value={month} onChange={event => { setMonth(event.target.value); setPage(1); }} /></label>
        <label className="flex-1 basis-56">Search payslips<input type="search" className={inputCls} aria-label="Search payslips" placeholder="Search payslips" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
      </div>
      <RequestStatus {...list} />
      {list.data && <Metrics items={[
        { label: "Matching payslips", value: list.data.pagination.total, icon: FileText, tone: "blue" },
        { label: "Net pay on this page", value: money(list.data.payslips.reduce((sum, row) => sum + Number(row.salary.net_pay), 0)), icon: Wallet, tone: "violet" },
        { label: "Paid on this page", value: money(list.data.payslips.reduce((sum, row) => sum + Number(row.payment.paid_amount), 0)), icon: CircleCheck, tone: "green" },
        { label: "Due on this page", value: money(list.data.payslips.reduce((sum, row) => sum + Number(row.payment.outstanding_amount), 0)), icon: Clock3, tone: "rose" },
      ]} />}
      {list.data && <PayrollTable columns={["Payslip", "Staff", "Month", "Net pay", "Payment status", "Action"]} rows={list.data.payslips.map(row => ({
        id: row.id, cells: [<LongId value={row.payslip_no} />, <StaffName name={row.staff_name} code={row.staff_code} />, row.payroll_month, <strong className="text-violet-900">{money(row.salary.net_pay)}</strong>,
          <Badge text={row.payment.payment_status} />, <button className={btn} onClick={() => setSelected(row.id)}>View payslip</button>],
      }))} />}
      {pagination && <Pagination currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total} onPageChange={setPage} onPageSizeChange={setLimit} />}
    </>}
  </div>;
}
