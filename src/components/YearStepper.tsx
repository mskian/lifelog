import { memo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const YearStepper = memo(function YearStepper({
  year,
  onChange,
}: {
  year: number;
  onChange: (nextYear: number) => void;
}) {
  return (
    <div className="year-stepper">
      <button
        type="button"
        className="btn-icon"
        aria-label="Previous year"
        disabled={year <= 1900}
        onClick={() => onChange(year - 1)}
      >
        <ChevronLeft />
      </button>
      <span className="year-value">{year}</span>
      <button
        type="button"
        className="btn-icon"
        aria-label="Next year"
        disabled={year >= 9999}
        onClick={() => onChange(year + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
});
