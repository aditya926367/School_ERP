import type { useMonthRange } from "./useAccountantData";
import { inputCls } from "./feesShared";

export function DateRangeFields({ from, to, setFrom, setTo }: ReturnType<typeof useMonthRange>) {
  return <div className="report-filters flex flex-wrap gap-3">
    <label>From <input className={inputCls} type="date" required value={from} onChange={event => setFrom(event.target.value)} /></label>
    <label>To <input className={inputCls} type="date" required value={to} onChange={event => setTo(event.target.value)} /></label>
  </div>;
}
