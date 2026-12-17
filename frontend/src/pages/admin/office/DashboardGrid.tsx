import type { ReactNode } from "react";
import { moduleColors } from "./moduleColors";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

export type Tile = { label: string; icon: LucideIcon; open: () => void };
type Metric = [label: string, value: string | number, icon: LucideIcon];
type Collection = {
  title: string;
  amount: string;
  bars?: { label: string; amount: number; formatted: string }[];
  details: [label: string, value: string | number][];
  open: () => void;
};

const colors: string[] = Object.values(moduleColors);

export function DashboardCard({ children, className, color }: {
  children: ReactNode;
  className: string;
  color: string;
}) {
  return (
    <div className="dashboard-target min-w-0">
      <div data-dashboard-zoom style={{ backgroundColor: color }} className={`h-full rounded-lg text-white ${className}`}>
        {children}
      </div>
    </div>
  );
}

export function DashboardGrid({ metrics, tiles, quickActions, collection, summary }: {
  metrics: Metric[];
  tiles: Tile[];
  quickActions?: (Tile & { color: string })[];
  collection?: Collection;
  summary: Metric[];
}) {
  const peak = Math.max(1, ...(collection?.bars?.map(bar => bar.amount) ?? []));
  return <section className="@container space-y-4 tabular-nums" aria-label="School overview">
    <div className="grid grid-cols-2 gap-y-3 rounded-lg border border-slate-200 bg-white px-2 py-4 @min-[550px]:grid-cols-3 @min-[920px]:grid-cols-6">
      {metrics.map(([label, value, Icon], i) => (
        <div key={label} className="dashboard-target">
          <div data-dashboard-zoom className="flex h-full items-center gap-2.5 rounded-lg bg-white px-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full text-white @min-[1150px]:size-12"
            style={{ backgroundColor: colors[i] }}><Icon size={23}/></span>
          <div>
            <p className="text-xs font-semibold text-slate-600">{label}</p>
            <strong className="text-xl leading-tight text-slate-900">{value}</strong>
          </div>
          </div>
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4">
      <div aria-label="School modules" className="grid grid-cols-2 gap-3 @min-[350px]:grid-cols-3 @min-[520px]:grid-cols-4 @min-[680px]:grid-cols-6 @min-[940px]:grid-cols-8 @min-[1150px]:gap-4">
        {tiles.map(({ label, icon: Icon, open }, i) => (
          <button type="button" key={label} onClick={open} className="dashboard-target min-w-0 cursor-pointer rounded-lg">
            <span data-dashboard-zoom
            style={{ backgroundColor: Object.hasOwn(moduleColors, label) ? moduleColors[label as keyof typeof moduleColors] : colors[i % colors.length] }}
            className="flex h-full min-h-24 flex-col items-center justify-center gap-2 rounded-lg px-1 py-3 text-center text-xs font-semibold text-white shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 @min-[1150px]:min-h-28 @min-[1150px]:text-sm">
            <Icon className="size-8 @min-[1150px]:size-10" strokeWidth={2.1} aria-hidden/>
              {label}
            </span>
          </button>
        ))}
      </div>
      {quickActions && <section aria-label="Quick Actions">
        <h2 className="mb-2 text-sm font-bold text-slate-900">Quick Actions</h2>
        <div className="flex gap-2 overflow-x-auto px-3 pt-2 pb-4">
          {quickActions.map(({label, icon: Icon, open, color}) => (
            <button key={label} type="button" onClick={open} className="dashboard-target min-w-28 flex-1 cursor-pointer rounded-lg">
              <span data-dashboard-zoom
              style={{ backgroundColor: color }}
              className="flex h-full flex-col items-center justify-center gap-1.5 rounded-lg border border-transparent px-2 py-2.5 text-center text-xs font-semibold text-white shadow-sm hover:brightness-110 focus-visible:outline-2 focus-visible:outline-sky-600 @min-[1150px]:flex-row">
              <Icon size={19} className="shrink-0" aria-hidden/>
                {label}
              </span>
            </button>
          ))}
        </div>
      </section>}
      {collection && <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white">
        <button type="button" onClick={collection.open} data-no-hover className="flex items-center justify-between rounded-t-lg bg-[#1e3a8a] px-4 py-3 text-sm font-bold text-white">
          {collection.title}<ArrowUpRight size={18}/>
        </button>
        <div className="px-4 py-4 text-center text-2xl font-bold text-slate-900">{collection.amount}</div>
        {!!collection.bars?.length && <div className="grid gap-4 px-4 pb-4 @min-[940px]:grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
          {collection.bars.map(bar => <div key={bar.label} className="rounded bg-white">
            <div className="mb-1 flex justify-between gap-2 text-xs text-slate-600 @min-[940px]:mb-2 @min-[940px]:flex-col @min-[940px]:gap-1">
              <span>{bar.label}</span><strong className="break-words text-slate-800">{bar.formatted}</strong>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-sky-600" style={{ width: (100 * bar.amount / peak) + "%" }}/>
            </div>
          </div>)}
        </div>}
        <dl className={collection.details.length === 1 ? "pb-4 pt-1" : "grid grid-cols-2 gap-px border-t border-slate-200 bg-slate-200 @min-[600px]:grid-cols-4"}>
          {collection.details.map(([label,value]) => <div key={label} className={collection.details.length === 1 ? "flex items-center justify-center gap-2" : "flex flex-col-reverse bg-white px-1 py-3 text-center"}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="break-all text-sm font-bold text-blue-900">{value}</dd>
          </div>)}
        </dl>
      </section>}
    </div>
    <div className="grid grid-cols-2 gap-3 @min-[750px]:grid-cols-4">
      {summary.map(([label, value, Icon], i) => <DashboardCard key={label}
        className="flex items-center justify-between gap-1 p-3 @min-[1050px]:p-5"
        color={colors[[4,2,1,3][i]]}>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 @min-[1050px]:size-14"><Icon size={24}/></span>
        <div className="text-right"><p className="text-[11px] font-semibold uppercase tracking-wide">{label}</p>
          <strong className="break-all text-xl @min-[1050px]:text-2xl">{value}</strong></div>
      </DashboardCard>)}
    </div>
  </section>;
}
