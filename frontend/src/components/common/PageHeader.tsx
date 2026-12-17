import type { ReactNode } from "react";

type PageHeaderProps = {
  breadcrumb?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
};

// admin:… classes only apply on the admin's pages (see index.css)
export default function PageHeader({
  breadcrumb,
  title,
  description,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <div className={`flex flex-col justify-between gap-4 sm:flex-row sm:items-center ${className}`}>
      <div>
        {breadcrumb && <p className="text-sm text-gray-500 admin:font-medium admin:text-indigo-500">{breadcrumb}</p>}
        <h1 className="mt-1 text-2xl font-bold text-gray-900 admin:bg-gradient-to-r admin:from-indigo-700 admin:via-violet-600 admin:to-fuchsia-600 admin:bg-clip-text admin:font-extrabold admin:tracking-tight admin:text-transparent">
          {title}
        </h1>
        {description && <p className="mt-1 text-sm text-gray-500 admin:text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
    </div>
  );
}
