import { memo, useMemo, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ChartNoAxesCombined,
  TrendingUp,
} from "lucide-react";
import { ActivityHeatmap } from "../components/ActivityHeatmap";
import { InstallButton } from "../components/InstallButton";
import { navigate } from "../components/Navigation";
import { countTitle, num, safeCount, todayLabel } from "../lib/format";
import { icons, kinds, labels } from "../lib/journal";

type OverviewProps = {
  year: number;
  yearControls: ReactNode;
  total: number;
  datesCount: number;
  activeMonths: number;
  days: Record<string, number>;
  day: string;
  onPickDay: (day: string) => void;
  onFilter: (year?: number, kind?: string, day?: string) => void;
  kind: string;
  counts: number[];
};

export const OverviewPage = memo(function OverviewPage({
  year,
  yearControls,
  total,
  datesCount,
  activeMonths,
  days,
  day,
  onPickDay,
  onFilter,
  kind,
  counts,
}: OverviewProps) {
  const todayText = useMemo(() => todayLabel(), []);
  const safeTotal = safeCount(total);
  const safeDays = safeCount(datesCount);
  const safeMonths = safeCount(activeMonths);

  return (
    <div className="page-stack">
      <section className="page-header">
        <div>
          <span className="eyebrow">Your journal</span>
          <h1>Overview</h1>
          <p className="page-subtitle">{todayText}</p>
        </div>
        <div className="header-actions">
          <InstallButton mobileOnly />
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate("recap")}
          >
            <ChartNoAxesCombined />
            <span>Yearly recap</span>
          </button>
        </div>
      </section>

      <section className="kpi-grid" aria-label="Yearly highlights">
        <div className="surface-card kpi-card">
          <div className="kpi-icon">
            <BookOpen />
          </div>
          <div className="kpi-copy">
            <strong title={countTitle(safeTotal)}>{num(safeTotal)}</strong>
            <span>Entries in {year}</span>
          </div>
        </div>
        <div className="surface-card kpi-card">
          <div className="kpi-icon">
            <CalendarCheck />
          </div>
          <div className="kpi-copy">
            <strong title={countTitle(safeDays)}>{num(safeDays)}</strong>
            <span>Active days</span>
          </div>
        </div>
        <div className="surface-card kpi-card">
          <div className="kpi-icon">
            <TrendingUp />
          </div>
          <div className="kpi-copy">
            <strong title={countTitle(safeMonths)}>{num(safeMonths)}</strong>
            <span>Active months</span>
          </div>
        </div>
      </section>

      <section className="surface-card section-card">
        <div className="card-header">
          <div>
            <h2>Life activity</h2>
            <p className="card-caption">
              Daily contribution dots across {year}.
            </p>
          </div>
          {yearControls}
        </div>
        <ActivityHeatmap
          year={year}
          days={days}
          selectedDay={day}
          onSelectDay={onPickDay}
        />
      </section>

      <section className="category-section">
        <div className="section-bar">
          <h2>Categories</h2>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              onFilter(year, "", "");
              navigate("entries");
            }}
          >
            <span>View all entries</span>
            <ArrowRight />
          </button>
        </div>
        <div className="category-grid">
          {icons.map((Icon, idx) => {
            const count = safeCount(counts[idx]);
            return (
              <button
                key={kinds[idx]}
                type="button"
                className={"surface-card category-card tone-" + idx}
                aria-pressed={kind === kinds[idx]}
                onClick={() => {
                  onFilter(year, kinds[idx], "");
                  navigate("entries");
                }}
              >
                <div className="category-card-top">
                  <span className="category-icon-box">
                    <Icon />
                  </span>
                  <ArrowRight className="category-arrow" />
                </div>
                <strong className="category-count" title={countTitle(count)}>
                  {num(count)}
                </strong>
                <span className="category-label">{labels[idx]}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
});
