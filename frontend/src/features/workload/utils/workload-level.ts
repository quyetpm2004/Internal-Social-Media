import type { WorkloadLevel } from "@/features/workload/types/workload.type";

export function levelOfPercent(percent: number): WorkloadLevel {
  if (percent < 70) return "FREE";
  if (percent <= 100) return "OK";
  if (percent <= 120) return "WARNING";
  return "OVERLOADED";
}

export function workloadBarClass(level: WorkloadLevel) {
  switch (level) {
    case "FREE":
      return "bg-sky-400";
    case "OK":
      return "bg-emerald-500";
    case "WARNING":
      return "bg-amber-500";
    case "OVERLOADED":
      return "bg-rose-500";
  }
}

export function workloadTextClass(level: WorkloadLevel) {
  switch (level) {
    case "FREE":
      return "text-sky-600";
    case "OK":
      return "text-emerald-600";
    case "WARNING":
      return "text-amber-600";
    case "OVERLOADED":
      return "text-rose-600";
  }
}

export function minutesToHours(minutes: number) {
  return Math.round((minutes / 60) * 10) / 10;
}

export function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function startOfWeekIso(date: Date) {
  const utc = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const weekday = utc.getUTCDay();
  const offset = weekday === 0 ? 6 : weekday - 1;
  utc.setUTCDate(utc.getUTCDate() - offset);
  return isoDate(utc);
}

function addDaysIso(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
}

export function shiftWeekIso(weekStart: string, weeks: number) {
  return addDaysIso(weekStart, weeks * 7);
}

export function weekEndIso(weekStart: string) {
  return addDaysIso(weekStart, 6);
}
