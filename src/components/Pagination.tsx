import { memo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { countTitle, num, safeCount } from "../lib/format";

export const Pagination = memo(function Pagination({
  page,
  pages,
  onNavigate,
}: {
  page: number;
  pages: number;
  onNavigate: (target: number) => void;
}) {
  const safePages = Math.max(1, safeCount(pages));
  const safePage = Math.min(safePages, Math.max(1, safeCount(page) || 1));
  const start = Math.max(1, Math.min(safePage - 1, safePages - 2));
  const windowPages = Array.from(
    { length: Math.min(3, safePages) },
    (_, idx) => start + idx,
  );

  return (
    <div className="pagination-wrap">
      <nav className="pagination-bar" aria-label="Timeline pages">
        <button
          type="button"
          className="btn-icon"
          aria-label="First page"
          disabled={safePage === 1}
          onClick={() => onNavigate(1)}
        >
          <ChevronsLeft />
        </button>
        <button
          type="button"
          className="btn-icon"
          aria-label="Previous page"
          disabled={safePage === 1}
          onClick={() => onNavigate(safePage - 1)}
        >
          <ChevronLeft />
        </button>
        {windowPages.map((p) => (
          <button
            key={p}
            type="button"
            className="page-num"
            aria-label={"Page " + num(p)}
            title={countTitle(p)}
            aria-current={safePage === p ? "page" : undefined}
            onClick={() => onNavigate(p)}
          >
            {num(p)}
          </button>
        ))}
        <button
          type="button"
          className="btn-icon"
          aria-label="Next page"
          disabled={safePage >= safePages}
          onClick={() => onNavigate(safePage + 1)}
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          className="btn-icon"
          aria-label="Last page"
          disabled={safePage >= safePages}
          onClick={() => onNavigate(safePages)}
        >
          <ChevronsRight />
        </button>
      </nav>
      <p className="pagination-meta" aria-live="polite">
        Page <span title={countTitle(safePage)}>{num(safePage)}</span> of{" "}
        <span title={countTitle(safePages)}>{num(safePages)}</span>
      </p>
    </div>
  );
});
