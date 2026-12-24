import type { Recurrence } from "./types";

// Due dates are plain YYYY-MM-DD strings, so they never shift between time zones.

export function toISODate(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Adds months, using the last day when the target month is too short. */
export function addMonths(iso: string, months: number) {
  const [y, m, day] = iso.split("-").map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** The first repeat after both the current due date and today. */
export function nextDueDate(due: string, rule: Exclude<Recurrence, "none">, today: string) {
  if (rule === "monthly") {
    let n = 1;
    while (addMonths(due, n) <= today) n++;
    return addMonths(due, n);
  }
  const step = rule === "daily" ? 1 : 7;
  const daysLate = Math.max(0, (Date.parse(today) - Date.parse(due)) / 86_400_000);
  return addDays(due, (Math.floor(daysLate / step) + 1) * step);
}

export function formatDue(iso: string, today: string) {
  if (iso === today) return "Today";
  if (iso === addDays(today, 1)) return "Tomorrow";
  if (iso === addDays(today, -1)) return "Yesterday";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
}
