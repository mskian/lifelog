import { memo, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  House,
  Plus,
  TrendingUp,
} from "lucide-react";
import { KindIcon } from "../components/Brand";
import { navigate } from "../components/Navigation";
import { countTitle, dateLabel, monthLabels, num, safeCount } from "../lib/format";
import { kinds, labels } from "../lib/journal";

type RecapProps = {
  year: number;
  yearControls: ReactNode;
  isPending: boolean;
  failure: Error | null;
  total: number;
  datesCount: number;
  activeMonths: number;
  months: number[];
  days: Record<string, number>;
  peak: string;
  onFilter: (year?: number, kind?: string, day?: string) => void;
  counts: number[];
};

export const RecapPage = memo(function RecapPage({
  year,
  yearControls,
  isPending,
  failure,
  total,
  datesCount,
  activeMonths,
  months,
  days,
  peak,
  onFilter,
  counts,
}: RecapProps) {
  const safeTotal = safeCount(total);
  const safeDays = safeCount(datesCount);
  const safeMonths = safeCount(activeMonths);
  const maxMonth = Math.max(...months.map(safeCount), 1);
  const peakCount = peak ? safeCount(days[peak]) : 0;

  return (
    <div className="page-stack">
      <section className="page-header">
        <div>
          <span className="eyebrow">Yearly recap</span>
          <h1>{year} in review</h1>
        </div>
        {yearControls}
      </section>

      {isPending ? (
        <div className="surface-card loading-card" aria-busy="true">
          <div className="skeleton-line skeleton-lg" />
          <div className="skeleton-line skeleton-md" />
          <div className="skeleton-line skeleton-sm" />
        </div>
      ) : (
        !failure && (
          <>
            <section className="surface-card recap-hero">
              <div className="recap-metric">
                <BookOpen />
                <strong title={countTitle(safeTotal)}>{num(safeTotal)}</strong>
                <span>Entries</span>
              </div>
              <div className="recap-metric">
                <CalendarCheck />
                <strong title={countTitle(safeDays)}>{num(safeDays)}</strong>
                <span>Active days</span>
              </div>
              <div className="recap-metric">
                <TrendingUp />
                <strong title={countTitle(safeMonths)}>
                  {num(safeMonths)}
                </strong>
                <span>Active months</span>
              </div>
            </section>

            {!safeTotal ? (
              <section className="surface-card empty-card">
                <span className="empty-icon">
                  <CalendarDays />
                </span>
                <h2>No entries in {year}</h2>
                <p className="muted-copy">
                  Switch years or write your first entry for {year}.
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => navigate("new")}
                >
                  <Plus />
                  <span>New entry</span>
                </button>
              </section>
            ) : (
              <div className="recap-grid">
                <section className="surface-card section-card">
                  <div className="card-header">
                    <h2>Monthly cadence</h2>
                  </div>
                  <div className="month-bars">
                    {months.map((rawCount, idx) => {
                      const count = safeCount(rawCount);
                      return (
                        <div className="month-row" key={monthLabels[idx]}>
                          <span className="month-name">{monthLabels[idx]}</span>
                          <progress
                            aria-label={"Entries in " + monthLabels[idx]}
                            value={count}
                            max={maxMonth}
                          />
                          <strong
                            className="month-value"
                            title={countTitle(count)}
                          >
                            {num(count)}
                          </strong>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <div className="recap-side">
                  <section className="surface-card section-card">
                    <div className="card-header">
                      <h2>By category</h2>
                    </div>
                    <div className="breakdown-list">
                      {labels.map((label, idx) => {
                        const count = safeCount(counts[idx]);
                        return (
                          <button
                            key={label}
                            type="button"
                            className={"breakdown-row tone-" + idx}
                            disabled={!count}
                            onClick={() => {
                              onFilter(year, kinds[idx], "");
                              navigate("entries");
                            }}
                          >
                            <span className="breakdown-badge">
                              <KindIcon index={idx} />
                            </span>
                            <span className="breakdown-name">{label}</span>
                            <strong
                              className="breakdown-count"
                              title={countTitle(count)}
                            >
                              {num(count)}
                            </strong>
                            <ChevronRight className="breakdown-chevron" />
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {peak && peakCount > 0 && (
                    <section className="surface-card peak-card">
                      <span className="eyebrow">Most active day</span>
                      <h2>{dateLabel(peak)}</h2>
                      <p className="muted-copy" title={countTitle(peakCount)}>
                        {num(peakCount)}{" "}
                        {peakCount === 1
                          ? "entry recorded"
                          : "entries recorded"}
                      </p>
                      <button
                        type="button"
                        className="btn-subtle"
                        onClick={() => {
                          onFilter(year, "", peak);
                          navigate("entries");
                        }}
                      >
                        <span>Open day</span>
                        <ArrowRight />
                      </button>
                    </section>
                  )}
                </div>
              </div>
            )}
          </>
        )
      )}

      <div className="center-action">
        <button
          type="button"
          className="btn-ghost"
          onClick={() => navigate("dashboard")}
        >
          <House />
          <span>Return to overview</span>
        </button>
      </div>
    </div>
  );
});
