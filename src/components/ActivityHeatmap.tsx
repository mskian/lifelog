import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
} from "react";
import { dateLabel, localDay, monthLabels, num, safeCount } from "../lib/format";

type WeekColumn = {
  monthLabel: string;
  dates: (string | null)[];
};

function buildYearWeeks(year: number): WeekColumn[] {
  const start = Date.UTC(year, 0, 1);
  const offset = new Date(start).getUTCDay();
  const length = Math.round((Date.UTC(year + 1, 0, 1) - start) / 86400000);
  const totalWeeks = Math.ceil((length + offset) / 7);
  const weeks: WeekColumn[] = [];
  let lastMonth = -1;

  for (let w = 0; w < totalWeeks; w++) {
    const dates: (string | null)[] = [];
    let label = "";

    for (let d = 0; d < 7; d++) {
      const idx = w * 7 + d - offset;
      if (idx < 0 || idx >= length) {
        dates.push(null);
      } else {
        const iso = new Date(start + 86400000 * idx).toISOString().slice(0, 10);
        dates.push(iso);
        const month = Number(iso.slice(5, 7)) - 1;
        if (!label && (iso.endsWith("-01") || (w === 0 && month !== lastMonth))) {
          if (month !== lastMonth) {
            label = monthLabels[month] || "";
            lastMonth = month;
          }
        }
      }
    }

    weeks.push({ monthLabel: label, dates });
  }

  return weeks;
}

const HeatmapMatrix = memo(function HeatmapMatrix({
  weeks,
  days,
  selectedDay,
  onSelectDay,
  onPreviewDay,
}: {
  weeks: WeekColumn[];
  days: Record<string, number>;
  selectedDay: string;
  onSelectDay: (day: string) => void;
  onPreviewDay: (day: string) => void;
}) {
  const handlePointerOver = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        "button[data-day]",
      );
      if (target?.dataset.day) onPreviewDay(target.dataset.day);
    },
    [onPreviewDay],
  );

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        "button[data-day]",
      );
      if (target?.dataset.day) onPreviewDay(target.dataset.day);
    },
    [onPreviewDay],
  );

  const handleLeave = useCallback(() => {
    onPreviewDay("");
  }, [onPreviewDay]);

  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        "button[data-day]",
      );
      const dayStr = target?.dataset.day;
      if (!dayStr || target.disabled) return;
      onSelectDay(selectedDay === dayStr ? "" : dayStr);
    },
    [onSelectDay, selectedDay],
  );

  return (
    <div
      className="heatmap-grid"
      onMouseOver={handlePointerOver}
      onMouseLeave={handleLeave}
      onFocus={handleFocus}
      onBlur={handleLeave}
      onClick={handleClick}
    >
      <div className="heatmap-col heatmap-axis" aria-hidden="true">
        <span className="heatmap-month-slot" />
        <span className="axis-label" />
        <span className="axis-label">Mon</span>
        <span className="axis-label" />
        <span className="axis-label">Wed</span>
        <span className="axis-label" />
        <span className="axis-label">Fri</span>
        <span className="axis-label" />
      </div>
      {weeks.map((week, weekIdx) => (
        <div className="heatmap-col" key={weekIdx}>
          <span className="heatmap-month-slot">
            {week.monthLabel && (
              <span className="heatmap-month">{week.monthLabel}</span>
            )}
          </span>
          {week.dates.map((dateStr, idx) => {
            if (!dateStr) return <span className="dot-spacer" key={idx} />;
            const count = safeCount(days[dateStr]);
            const level = Math.min(4, count);
            const caption =
              dateLabel(dateStr) +
              " · " +
              num(count) +
              (count === 1 ? " entry" : " entries");

            return (
              <button
                key={dateStr}
                type="button"
                data-day={dateStr}
                disabled={!count}
                aria-label={caption}
                title={caption}
                className={
                  "heat-dot level-" +
                  level +
                  (selectedDay === dateStr ? " is-selected" : "")
                }
              />
            );
          })}
        </div>
      ))}
    </div>
  );
});

export const ActivityHeatmap = memo(function ActivityHeatmap({
  year,
  days,
  selectedDay,
  onSelectDay,
}: {
  year: number;
  days: Record<string, number>;
  selectedDay: string;
  onSelectDay: (day: string) => void;
}) {
  const weeks = useMemo(() => buildYearWeeks(year), [year]);
  const scroller = useRef<HTMLDivElement>(null);
  const [previewDay, setPreviewDay] = useState("");

  useEffect(() => {
    setPreviewDay("");
    const container = scroller.current;
    if (!container) return;
    const today = localDay();
    if (year === Number(today.slice(0, 4))) {
      const monthRatio = (Number(today.slice(5, 7)) - 0.5) / 12;
      container.scrollLeft = Math.max(
        0,
        container.scrollWidth * monthRatio - container.clientWidth / 2,
      );
    } else {
      container.scrollLeft = 0;
    }
  }, [year]);

  const inspectedDay = previewDay || (selectedDay.startsWith(year + "-") ? selectedDay : "");
  const inspectedCount = inspectedDay ? safeCount(days[inspectedDay]) : 0;

  return (
    <div className="heatmap-shell">
      <div ref={scroller} className="heatmap-scroll">
        <HeatmapMatrix
          weeks={weeks}
          days={days}
          selectedDay={selectedDay}
          onSelectDay={onSelectDay}
          onPreviewDay={setPreviewDay}
        />
      </div>
      <div className="heatmap-footer">
        <span className="heatmap-readout" aria-live="polite">
          {inspectedDay
            ? dateLabel(inspectedDay) +
              " · " +
              num(inspectedCount) +
              (inspectedCount === 1 ? " entry" : " entries")
            : "Select a highlighted dot to view entries"}
        </span>
        <div className="heatmap-legend" aria-label="Activity intensity legend">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <i key={level} className={"heat-dot legend-dot level-" + level} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
});
