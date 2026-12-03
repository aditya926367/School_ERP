import type { LucideIcon } from "lucide-react";
interface DashboardStatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description: string;
}
export default function DashboardStatCard({
  title,
  value,
  icon: Icon,
  description,
}: DashboardStatCardProps) {
  return (
    <div className="min-w-0 rounded-xl border
      border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center
        justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold
            tabular-nums text-gray-900">
            {value}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {description}
          </p>
        </div>
        <div className="shrink-0 rounded-lg bg-blue-50 p-3">
          <Icon className="h-6 w-6 text-blue-600" />
        </div>
      </div>
    </div>
  );
}