// Colourful stat-card look for admin pages (same as the admin dashboard and
// SummaryCard on admin pages). Pages keep their own markup and use
// statCardClass / statChip(tone) from here and <StatGlow tone={tone} /> from
// ./StatGlow. `tone` is the page's existing colour classes
// (e.g. "bg-emerald-50 text-emerald-700"); its colour family picks the gradient.

const ACCENTS: Record<string, { chip: string; glow: string; bar: string }> = {
  indigo: { chip: "from-indigo-500 to-blue-500 shadow-indigo-500/30", glow: "from-indigo-400 to-blue-400", bar: "from-indigo-500 to-blue-500" },
  blue: { chip: "from-blue-500 to-indigo-500 shadow-blue-500/30", glow: "from-blue-400 to-indigo-400", bar: "from-blue-500 to-indigo-500" },
  sky: { chip: "from-sky-500 to-cyan-500 shadow-sky-500/30", glow: "from-sky-400 to-cyan-400", bar: "from-sky-500 to-cyan-500" },
  cyan: { chip: "from-cyan-500 to-sky-500 shadow-cyan-500/30", glow: "from-cyan-400 to-sky-400", bar: "from-cyan-500 to-sky-500" },
  violet: { chip: "from-violet-500 to-fuchsia-500 shadow-violet-500/30", glow: "from-violet-400 to-fuchsia-400", bar: "from-violet-500 to-fuchsia-500" },
  purple: { chip: "from-purple-500 to-fuchsia-500 shadow-purple-500/30", glow: "from-purple-400 to-fuchsia-400", bar: "from-purple-500 to-fuchsia-500" },
  fuchsia: { chip: "from-fuchsia-500 to-pink-500 shadow-fuchsia-500/30", glow: "from-fuchsia-400 to-pink-400", bar: "from-fuchsia-500 to-pink-500" },
  pink: { chip: "from-pink-500 to-rose-500 shadow-pink-500/30", glow: "from-pink-400 to-rose-400", bar: "from-pink-500 to-rose-500" },
  emerald: { chip: "from-emerald-500 to-teal-500 shadow-emerald-500/30", glow: "from-emerald-400 to-teal-400", bar: "from-emerald-500 to-teal-500" },
  green: { chip: "from-green-500 to-emerald-500 shadow-green-500/30", glow: "from-green-400 to-emerald-400", bar: "from-green-500 to-emerald-500" },
  teal: { chip: "from-teal-500 to-emerald-500 shadow-teal-500/30", glow: "from-teal-400 to-emerald-400", bar: "from-teal-500 to-emerald-500" },
  amber: { chip: "from-amber-400 to-orange-500 shadow-amber-500/30", glow: "from-amber-300 to-orange-400", bar: "from-amber-400 to-orange-500" },
  orange: { chip: "from-orange-400 to-red-500 shadow-orange-500/30", glow: "from-orange-300 to-red-400", bar: "from-orange-400 to-red-500" },
  yellow: { chip: "from-yellow-400 to-amber-500 shadow-yellow-500/30", glow: "from-yellow-300 to-amber-400", bar: "from-yellow-400 to-amber-500" },
  red: { chip: "from-red-500 to-rose-500 shadow-red-500/30", glow: "from-red-400 to-rose-400", bar: "from-red-500 to-rose-500" },
  rose: { chip: "from-rose-500 to-pink-500 shadow-rose-500/30", glow: "from-rose-400 to-pink-400", bar: "from-rose-500 to-pink-500" },
  slate: { chip: "from-slate-500 to-slate-700 shadow-slate-500/30", glow: "from-slate-300 to-slate-400", bar: "from-slate-400 to-slate-600" },
  gray: { chip: "from-slate-500 to-slate-700 shadow-slate-500/30", glow: "from-slate-300 to-slate-400", bar: "from-slate-400 to-slate-600" },
};

export function accent(tone: string) {
  const family = /\btext-([a-z]+)-\d{2,3}\b/.exec(tone)?.[1] ?? /\bbg-([a-z]+)-\d{2,3}\b/.exec(tone)?.[1] ?? "indigo";
  return ACCENTS[family] ?? ACCENTS.indigo;
}

// The card itself (isolate: the glow sits behind the text, above the white)
export const statCardClass =
  "erp-stat-card group relative isolate overflow-hidden rounded-2xl border border-white bg-white p-5 shadow-md shadow-slate-200/70 ring-1 ring-slate-200/60 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-500/15";

// Gradient icon chip in the card's colour (add size/padding classes as needed)
export function statChip(tone: string) {
  return `inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ring-2 ring-white transition duration-300 group-hover:scale-110 group-hover:rotate-3 ${accent(tone).chip}`;
}

