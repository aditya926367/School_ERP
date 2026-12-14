import { useState } from "react";
import { getPayslip, getPayslips } from "../../../../api/payrollApi";
import Pagination from "../../../components/common/Pagination";
import { money } from "../feeFormat";
import { AccountantPageLoader, btn, card, Head, inputCls, RecordsTable, RequestStatus } from "../feesShared";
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

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Payslips" sub="View and print payslips from approved payroll." />
    {selected ? <>
      <button className={btn + " print:hidden"} onClick={() => setSelected("")}>Back to payslips</button>
      <RequestStatus {...document} />
      {slip && <section className={card + " space-y-4 p-6"}>
        <h2 className="text-xl font-semibold">{slip.school?.name}</h2>
        <p>{slip.school?.address}</p>
        <h3 className="text-lg font-semibold">{slip.payslip_no} · {slip.payroll_month}</h3>
        <p>{slip.staff_name} · {slip.staff_code} · {slip.designation}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <RecordsTable columns={["Earnings", "Amount"]} rows={slip.earnings_breakdown.map(row => ({ id: row.name, cells: [row.name, money(row.amount)] }))} />
          <RecordsTable columns={["Deductions", "Amount"]} rows={slip.deduction_breakdown.map(row => ({ id: row.name, cells: [row.name, money(row.amount)] }))} />
        </div>
        <p>Gross {money(slip.salary.gross_pay)} · Net {money(slip.salary.net_pay)} · Paid {money(slip.payment.paid_amount)} · Outstanding {money(slip.payment.outstanding_amount)}</p>
        <button className={btn + " print:hidden"} onClick={() => window.print()}>Print payslip</button>
      </section>}
    </> : <>
      <div className="flex flex-wrap gap-3">
        <label>Payroll month <input className={inputCls} type="month" value={month} onChange={event => { setMonth(event.target.value); setPage(1); }} /></label>
        <input className={inputCls} aria-label="Search payslips" placeholder="Search payslips" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
      </div>
      <RequestStatus {...list} />
      {list.data && <RecordsTable columns={["Payslip", "Staff", "Month", "Net pay", "Payment status", "Action"]} rows={list.data.payslips.map(row => ({
        id: row.id, cells: [row.payslip_no, `${row.staff_name} · ${row.staff_code}`, row.payroll_month, money(row.salary.net_pay),
          row.payment.payment_status.replaceAll("_", " "), <button className={btn} onClick={() => setSelected(row.id)}>View payslip</button>],
      }))} />}
      {pagination && <Pagination currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total} onPageChange={setPage} onPageSizeChange={setLimit} />}
    </>}
  </div>;
}
