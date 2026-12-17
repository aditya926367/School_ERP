import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { card, RecordsTable } from "../feesShared";

export const pageStyle = "min-h-screen min-w-0 space-y-5 bg-slate-50 p-3 sm:p-6 print:min-h-0 print:bg-white print:p-0";
export const panel = card + " flex flex-wrap items-end gap-4 p-5 text-sm font-medium text-slate-700 [&_label]:grid [&_label]:min-w-0 [&_label]:gap-2 [&_input]:min-w-0 [&_input]:focus:ring-2 [&_input]:focus:ring-indigo-100";
export const editor = panel + " [&_label]:flex-1 [&_label]:basis-48 [&_input]:w-full [&_select]:w-full";

const tones = {
  blue: "border-blue-700 bg-blue-50 text-blue-900",
  violet: "border-violet-700 bg-violet-50 text-violet-900",
  green: "border-emerald-700 bg-emerald-50 text-emerald-900",
  rose: "border-rose-700 bg-rose-50 text-rose-900",
  amber: "border-amber-700 bg-amber-50 text-amber-900",
};

export function PayrollHeader({ icon: Icon, title, sub, children }: {
  icon: LucideIcon; title: string; sub: string; children?: ReactNode;
}) {
  return <header className="flex flex-wrap items-center justify-between gap-4 print:hidden">
    <div className="flex items-center gap-4">
      <span className="rounded-2xl bg-indigo-100 p-3 text-indigo-800"><Icon size={28} aria-hidden /></span>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{sub}</p>
      </div>
    </div>
    {children}
  </header>;
}

export function Metrics({ items }: { items: {
  label: string; value: ReactNode; icon: LucideIcon; tone: keyof typeof tones;
}[] }) {
  // Cards wrap onto the next row instead of scrolling (the last one used to be cut off)
  return <dl className="grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] gap-4 print:grid-cols-2">
    {items.map(({ label, value, icon: Icon, tone }) => (
      <div key={label} className={`rounded-xl border p-5 shadow-sm print:p-2 print:shadow-none ${tones[tone]}`}>
        <dt className="flex items-center gap-2 text-sm font-medium">
          <span className="rounded-lg bg-white/80 p-2 print:hidden"><Icon size={18} aria-hidden /></span>{label}
        </dt>
        <dd className="mt-3 break-words text-2xl font-bold tabular-nums print:mt-1 print:text-base">{value}</dd>
      </div>
    ))}
  </dl>;
}

export function PayrollTable(props: Parameters<typeof RecordsTable>[0]) {
  return <div className="tabular-nums [&_th]:whitespace-nowrap [&_th]:bg-indigo-50 [&_th]:text-indigo-900 [&_td]:whitespace-nowrap [&_tbody_tr:hover]:bg-indigo-50/40 [&_button]:whitespace-nowrap">
    <RecordsTable {...props} />
  </div>;
}

export function StaffName({ name, code }: { name: string; code: string }) {
  return <span className="font-semibold text-slate-900">{name}<span className="mt-1 block text-xs font-normal text-slate-500">{code}</span></span>;
}

export function Badge({ text }: { text: string }) {
  const tone = ["paid", "reviewed", "approved"].includes(text) ? "green"
    : text === "unpaid" ? "rose" : "amber";
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${tones[tone]}`}>{text.replaceAll("_", " ")}</span>;
}
