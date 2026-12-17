import { NavLink } from "react-router-dom";
import type { ElementType } from "react";

type LinkItem = { label: string; path: string; icon: ElementType };

export default function SubNav({ title, items }: { title: string; items: LinkItem[] }) {
  return <nav aria-label={title} className="erp-nav flex overflow-x-auto border-b border-line bg-strip px-3 print:hidden">
    {items.map(({ label, path, icon: Icon }) =>
      <NavLink key={path} to={path} data-no-hover
        className="flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-3 py-3 text-[13px] font-semibold">
        <Icon size={16} aria-hidden />{label}
      </NavLink>
    )}
  </nav>;
}
