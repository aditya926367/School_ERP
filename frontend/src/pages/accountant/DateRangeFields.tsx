import { ReportToolbar } from "../../components/common/ErpUI";
import type { useMonthRange } from "./useAccountantData";
import { inputCls } from "./feesShared";

export function DateRangeFields({ from, to, setFrom, setTo, children }: React.PropsWithChildren<ReturnType<typeof useMonthRange>>) {
  return <ReportToolbar>
    <label>From <input className={inputCls} type="date" required value={from} onChange={event => setFrom(event.target.value)} /></label>
    <label>To <input className={inputCls} type="date" required value={to} onChange={event => setTo(event.target.value)} /></label>
    {children}
  </ReportToolbar>;
}
