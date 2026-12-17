import { ChevronLeft, ChevronRight } from "lucide-react";

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizes?: number[];
  itemLabel?: string;
  numbered?: boolean;
};

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 admin:border-slate-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 admin:text-slate-700 transition hover:bg-gray-50 admin:hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

export default function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  numbered = false,
  pageSizes = [5, 10, 20, 50],
   
}: PaginationProps) {
  const start =
    totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;

  const end = Math.min(currentPage * pageSize, totalItems);
  const safeTotalPages = Math.max(1, totalPages);

  const first = Math.max(1, Math.min(currentPage - 2, safeTotalPages - 4));
  return (
    <div className={numbered ? "flex flex-wrap items-center justify-between gap-3 px-3 py-3 tabular-nums" : "flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"}>
      {/* Left: Showing count and page size */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="whitespace-nowrap text-sm text-gray-600 admin:text-slate-600">
          Showing {start}{numbered ? " to " : "-"}{end} of {totalItems}{numbered && " entries"}
        </span>

        {(!numbered || onPageSizeChange) && <select
          value={pageSize}
          onChange={(e) => {
            onPageSizeChange?.(Number(e.target.value));
            onPageChange(1);
          }}
          className="h-9 rounded-xl border border-gray-200 admin:border-slate-200 px-2 text-sm text-gray-600 admin:text-slate-600 outline-none focus:border-blue-600 admin:focus:border-indigo-600"
          aria-label="Items per page"
        >
          {pageSizes.map((size) => (
            <option key={size} value={size}>
              {size} / page
            </option>
          ))}
        </select>}
      </div>

      {/* Right: Pagination controls */}
      {numbered ? <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1 text-sm [&>button]:min-w-8 [&>button]:rounded-md [&>button]:px-2 [&>button]:py-1.5 [&>button:disabled]:opacity-40">
        <button type="button" disabled={currentPage <= 1} onClick={() => onPageChange(1)}>First</button>
        <button type="button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}><ChevronLeft size={16} /></button>
        {Array.from({ length: Math.min(5, safeTotalPages) }, (_, i) => first + i).map(page =>
          <button type="button" key={page} aria-current={page === currentPage ? "page" : undefined}
            className={page === currentPage ? "bg-utility text-white" : "hover:bg-summary"}
            onClick={() => onPageChange(page)}>{page}</button>)}
        <button type="button" aria-label="Next page" disabled={currentPage >= safeTotalPages} onClick={() => onPageChange(currentPage + 1)}><ChevronRight size={16} /></button>
        <button type="button" disabled={currentPage >= safeTotalPages} onClick={() => onPageChange(safeTotalPages)}>Last</button>
      </nav> : <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={currentPage <= 1 || totalItems === 0}
          onClick={() =>
            onPageChange(Math.max(1, currentPage - 1))
          }
          className={buttonClass}
          aria-label="Previous page"
        >
          <ChevronLeft size={18} />
          Prev
        </button>

        <span className="whitespace-nowrap px-2 text-sm text-gray-600 admin:text-slate-600">
          {currentPage} of {safeTotalPages}
        </span>

        <button
          type="button"
          disabled={currentPage >= safeTotalPages || totalItems === 0}
          onClick={() =>
            onPageChange(Math.min(safeTotalPages, currentPage + 1))
          }
          className={buttonClass}
          aria-label="Next page"
        >
          Next
          <ChevronRight size={18} />
        </button>
      </div>}
    </div>
  );
}