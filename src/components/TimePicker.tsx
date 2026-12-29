import { memo } from "react";

const hours = Array.from({ length: 12 }, (_, idx) => idx + 1);
const minutes = Array.from({ length: 60 }, (_, idx) => idx);

export const TimePicker = memo(function TimePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const parts = (value || "00:00").split(":");
  const rawHour = Number(parts[0]);
  const rawMin = Number(parts[1]);
  const h = Number.isInteger(rawHour) && rawHour >= 0 && rawHour <= 23 ? rawHour : 0;
  const m = Number.isInteger(rawMin) && rawMin >= 0 && rawMin <= 59 ? rawMin : 0;

  function update(hour: number, minute: number) {
    onChange(
      [hour, minute].map((part) => String(part).padStart(2, "0")).join(":"),
    );
  }

  return (
    <fieldset className="field-group">
      <legend>Time · IST</legend>
      <div className="time-controls">
        <select
          aria-label="Hour"
          value={h % 12 || 12}
          onChange={(event) =>
            update((Number(event.target.value) % 12) + (h >= 12 ? 12 : 0), m)
          }
        >
          {hours.map((hour) => (
            <option key={hour} value={hour}>
              {hour}
            </option>
          ))}
        </select>
        <span className="time-colon" aria-hidden="true">
          :
        </span>
        <select
          aria-label="Minute"
          value={m}
          onChange={(event) => update(h, Number(event.target.value))}
        >
          {minutes.map((minute) => (
            <option key={minute} value={minute}>
              {String(minute).padStart(2, "0")}
            </option>
          ))}
        </select>
        <select
          aria-label="AM or PM"
          value={h >= 12 ? "PM" : "AM"}
          onChange={() => update((h + 12) % 24, m)}
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </fieldset>
  );
});
