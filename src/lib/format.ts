const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const exact = new Intl.NumberFormat("en-US");

export function safeCount(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.floor(parsed);
}

export function num(value: unknown): string {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return "0";
  const normalized = Object.is(parsed, -0) ? 0 : parsed;
  return compact.format(normalized);
}

export function exactNum(value: unknown): string {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return "0";
  const normalized = Object.is(parsed, -0) ? 0 : parsed;
  return exact.format(normalized);
}

export function countTitle(value: unknown): string | undefined {
  const safe = safeCount(value);
  return safe >= 1000 ? exactNum(safe) : undefined;
}

export const zone = "Asia/Kolkata";

const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
const clockFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const displayDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const fullDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "full",
  timeZone: zone,
});

export const localDay = () => calendar.format(new Date());
export const localTime = () => clockFormatter.format(new Date());
export const todayLabel = () => fullDate.format(new Date());

export function time(value: string): string {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value || "");
  if (!match) return "12:00 AM";
  const hour = Number(match[1]);
  const minute = match[2];
  return (hour % 12 || 12) + ":" + minute + " " + (hour >= 12 ? "PM" : "AM");
}

export function dateLabel(d: string): string {
  if (!d) return "";
  const parsed = Date.parse(d);
  if (!Number.isFinite(parsed)) return d;
  return displayDate.format(new Date(parsed));
}

export const monthLabels = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
