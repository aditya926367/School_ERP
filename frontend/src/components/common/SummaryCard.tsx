import type { ReactNode } from "react";

type SummaryCardProps = {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  iconClassName?: string;
  iconBackgroundClassName?: string;
  className?: string;
};

// On the admin's pages (admin:… classes, see index.css) the card gets the
// colourful dashboard look: a gradient icon chip in the card's own colour,
// a soft glow and a coloured bottom strip. Other roles keep the plain card.
const ADMIN_ACCENTS: Record<string, { chip: string; glow: string; bar: string }> = {
  indigo: { chip: "admin:from-indigo-500 admin:to-blue-500 admin:shadow-indigo-500/30", glow: "admin:from-indigo-400 admin:to-blue-400", bar: "admin:from-indigo-500 admin:to-blue-500" },
  blue: { chip: "admin:from-blue-500 admin:to-indigo-500 admin:shadow-blue-500/30", glow: "admin:from-blue-400 admin:to-indigo-400", bar: "admin:from-blue-500 admin:to-indigo-500" },
  sky: { chip: "admin:from-sky-500 admin:to-cyan-500 admin:shadow-sky-500/30", glow: "admin:from-sky-400 admin:to-cyan-400", bar: "admin:from-sky-500 admin:to-cyan-500" },
  cyan: { chip: "admin:from-cyan-500 admin:to-sky-500 admin:shadow-cyan-500/30", glow: "admin:from-cyan-400 admin:to-sky-400", bar: "admin:from-cyan-500 admin:to-sky-500" },
  violet: { chip: "admin:from-violet-500 admin:to-fuchsia-500 admin:shadow-violet-500/30", glow: "admin:from-violet-400 admin:to-fuchsia-400", bar: "admin:from-violet-500 admin:to-fuchsia-500" },
  purple: { chip: "admin:from-purple-500 admin:to-fuchsia-500 admin:shadow-purple-500/30", glow: "admin:from-purple-400 admin:to-fuchsia-400", bar: "admin:from-purple-500 admin:to-fuchsia-500" },
  fuchsia: { chip: "admin:from-fuchsia-500 admin:to-pink-500 admin:shadow-fuchsia-500/30", glow: "admin:from-fuchsia-400 admin:to-pink-400", bar: "admin:from-fuchsia-500 admin:to-pink-500" },
  pink: { chip: "admin:from-pink-500 admin:to-rose-500 admin:shadow-pink-500/30", glow: "admin:from-pink-400 admin:to-rose-400", bar: "admin:from-pink-500 admin:to-rose-500" },
  emerald: { chip: "admin:from-emerald-500 admin:to-teal-500 admin:shadow-emerald-500/30", glow: "admin:from-emerald-400 admin:to-teal-400", bar: "admin:from-emerald-500 admin:to-teal-500" },
  green: { chip: "admin:from-green-500 admin:to-emerald-500 admin:shadow-green-500/30", glow: "admin:from-green-400 admin:to-emerald-400", bar: "admin:from-green-500 admin:to-emerald-500" },
  teal: { chip: "admin:from-teal-500 admin:to-emerald-500 admin:shadow-teal-500/30", glow: "admin:from-teal-400 admin:to-emerald-400", bar: "admin:from-teal-500 admin:to-emerald-500" },
  amber: { chip: "admin:from-amber-400 admin:to-orange-500 admin:shadow-amber-500/30", glow: "admin:from-amber-300 admin:to-orange-400", bar: "admin:from-amber-400 admin:to-orange-500" },
  orange: { chip: "admin:from-orange-400 admin:to-red-500 admin:shadow-orange-500/30", glow: "admin:from-orange-300 admin:to-red-400", bar: "admin:from-orange-400 admin:to-red-500" },
  yellow: { chip: "admin:from-yellow-400 admin:to-amber-500 admin:shadow-yellow-500/30", glow: "admin:from-yellow-300 admin:to-amber-400", bar: "admin:from-yellow-400 admin:to-amber-500" },
  red: { chip: "admin:from-red-500 admin:to-rose-500 admin:shadow-red-500/30", glow: "admin:from-red-400 admin:to-rose-400", bar: "admin:from-red-500 admin:to-rose-500" },
  rose: { chip: "admin:from-rose-500 admin:to-pink-500 admin:shadow-rose-500/30", glow: "admin:from-rose-400 admin:to-pink-400", bar: "admin:from-rose-500 admin:to-pink-500" },
  slate: { chip: "admin:from-slate-500 admin:to-slate-700 admin:shadow-slate-500/30", glow: "admin:from-slate-300 admin:to-slate-400", bar: "admin:from-slate-400 admin:to-slate-600" },
  gray: { chip: "admin:from-slate-500 admin:to-slate-700 admin:shadow-slate-500/30", glow: "admin:from-slate-300 admin:to-slate-400", bar: "admin:from-slate-400 admin:to-slate-600" },
};

function accentFor(iconClassName: string) {
  const family = /\btext-([a-z]+)-\d{2,3}\b/.exec(iconClassName)?.[1] ?? "indigo";
  return ADMIN_ACCENTS[family] ?? ADMIN_ACCENTS.indigo;
}

export default function SummaryCard({
  label,
  value,
  icon,
  iconClassName = "text-blue-600",
  iconBackgroundClassName = "bg-blue-50",
  className = "",
}: SummaryCardProps) {
  const accent = accentFor(iconClassName);

  return (
    <div
      className={`erp-stat-card group relative overflow-hidden rounded-xl border border-gray-200 bg-white p-5 shadow-sm admin:rounded-2xl admin:border-white admin:shadow-md admin:shadow-slate-200/70 admin:ring-1 admin:ring-slate-200/60 admin:transition admin:duration-300 admin:hover:-translate-y-1 admin:hover:shadow-xl admin:hover:shadow-indigo-500/15 ${className}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-8 -top-8 hidden h-28 w-28 rounded-full bg-gradient-to-br opacity-20 blur-xl admin:block ${accent.glow}`}
      />
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 bottom-0 hidden h-1 bg-gradient-to-r admin:block ${accent.bar}`}
      />
      <div className="relative flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500 admin:text-xs admin:font-semibold admin:uppercase admin:tracking-wider admin:text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900 admin:tracking-tight admin:text-slate-900">{value}</p>
        </div>
        {icon && (
          <div
            className={`shrink-0 rounded-lg p-3 ${iconBackgroundClassName} ${iconClassName} admin:rounded-xl admin:bg-gradient-to-br admin:p-2.5 admin:text-white admin:shadow-md admin:ring-2 admin:ring-white admin:transition admin:duration-300 admin:group-hover:scale-110 admin:group-hover:rotate-3 ${accent.chip}`}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
