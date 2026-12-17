
type StatusBadgeProps = {
  status: string;
  className?: string;
};

const STATUS_COLORS: Record<string, string> = {
  // Success statuses
  active: "text-green-700 admin:text-emerald-700 border-green-700 admin:border-emerald-700",
  approved: "text-green-700 admin:text-emerald-700 border-green-700 admin:border-emerald-700",
  present: "text-green-700 admin:text-emerald-700 border-green-700 admin:border-emerald-700",
  paid: "text-green-700 admin:text-emerald-700 border-green-700 admin:border-emerald-700",
  completed: "text-green-700 admin:text-emerald-700 border-green-700 admin:border-emerald-700",
  passed: "text-green-700 admin:text-emerald-700 border-green-700 admin:border-emerald-700",
  returned: "text-green-700 admin:text-emerald-700 border-green-700 admin:border-emerald-700",
  success: "text-green-700 admin:text-emerald-700 border-green-700 admin:border-emerald-700",

  // Warning statuses
  pending: "text-yellow-700 border-yellow-700",
  issued: "text-yellow-700 border-yellow-700",
  partial: "text-yellow-700 border-yellow-700",
  "partially paid": "text-yellow-700 border-yellow-700",
  "in progress": "text-yellow-700 border-yellow-700",

  // Orange statuses
  late: "text-amber-700 border-amber-700",

  // Error statuses
  rejected: "text-red-700 border-red-700",
  absent: "text-red-700 border-red-700",
  overdue: "text-red-700 border-red-700",
  failed: "text-red-700 border-red-700",
  unpaid: "text-red-700 border-red-700",
  expired: "text-red-700 border-red-700",

  // Information statuses
  leave: "text-blue-600 admin:text-indigo-600 border-blue-600 admin:border-indigo-600",
  scheduled: "text-blue-600 admin:text-indigo-600 border-blue-600 admin:border-indigo-600",
  published: "text-blue-600 admin:text-indigo-600 border-blue-600 admin:border-indigo-600",

  // Neutral statuses
  inactive: "text-slate-500 border-slate-500",
  disabled: "text-slate-500 border-slate-500",
  cancelled: "text-slate-500 border-slate-500",
  draft: "text-slate-500 border-slate-500",
  closed: "text-slate-500 border-slate-500",
};

export default function StatusBadge({
  status,
  className = "",
}: StatusBadgeProps) {
  const normalized = status
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ");

  const colorClass =
    STATUS_COLORS[normalized] ??
    "text-slate-600 border-slate-600";

  return (
    <span
      className={`
        inline-flex
        items-center
        justify-center
        whitespace-nowrap
        rounded
        border
        bg-white
        px-2.5
        py-[3px]
        text-xs
        font-medium
        leading-4
        ${colorClass}
        ${className}
      `}
    >
      {status}
    </span>
  );
}
