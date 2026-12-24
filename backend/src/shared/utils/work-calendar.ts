export const MINUTES_PER_WORKDAY = 480;

const DAY_MS = 24 * 60 * 60 * 1000;

export function utcDay(date: Date): number {
  return Math.floor(date.getTime() / DAY_MS);
}

export function dayToDate(day: number): Date {
  return new Date(day * DAY_MS);
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isWeekend(day: number): boolean {
  const weekday = (day + 4) % 7;
  return weekday === 0 || weekday === 6;
}

export function isWorkingDay(day: number, holidays: ReadonlySet<number>): boolean {
  return !isWeekend(day) && !holidays.has(day);
}

export function countWorkingDaysBetween(
  startDay: number,
  endDay: number,
  holidays: ReadonlySet<number>,
): number {
  let count = 0;
  for (let day = startDay; day <= endDay; day += 1) {
    if (isWorkingDay(day, holidays)) count += 1;
  }
  return count;
}

export type WorkCalendar = {
  offsetOf(date: Date): number;
  endOffsetOf(date: Date): number;
  startDateOf(offset: number): Date;
  finishDateOf(offset: number): Date;
  workingDaysInclusive(from: Date, to: Date): number;
  workdayDiff(from: Date, to: Date): number;
  timeline(count: number): Date[];
};

export function createWorkCalendar(
  projectStart: Date,
  holidays: ReadonlySet<number>,
): WorkCalendar {
  const anchor = utcDay(projectStart);
  const workingDays: number[] = [];

  function workingDayAt(index: number): number {
    let day = workingDays.length > 0 ? workingDays[workingDays.length - 1] + 1 : anchor;
    while (workingDays.length <= index) {
      if (isWorkingDay(day, holidays)) workingDays.push(day);
      day += 1;
    }
    return workingDays[index];
  }

  function workingDaysBefore(day: number): number {
    return day <= anchor ? 0 : countWorkingDaysBetween(anchor, day - 1, holidays);
  }

  return {
    offsetOf(date) {
      return workingDaysBefore(utcDay(date)) * MINUTES_PER_WORKDAY;
    },
    endOffsetOf(date) {
      return workingDaysBefore(utcDay(date) + 1) * MINUTES_PER_WORKDAY;
    },
    startDateOf(offset) {
      return dayToDate(workingDayAt(Math.floor(offset / MINUTES_PER_WORKDAY)));
    },
    finishDateOf(offset) {
      const index = Math.max(0, Math.ceil(offset / MINUTES_PER_WORKDAY) - 1);
      return dayToDate(workingDayAt(index));
    },
    workingDaysInclusive(from, to) {
      return countWorkingDaysBetween(utcDay(from), utcDay(to), holidays);
    },
    workdayDiff(from, to) {
      const start = utcDay(from);
      const end = utcDay(to);
      if (end > start) return countWorkingDaysBetween(start + 1, end, holidays);
      if (end < start) return -countWorkingDaysBetween(end + 1, start, holidays);
      return 0;
    },
    timeline(count) {
      return Array.from({ length: count }, (_, index) => dayToDate(workingDayAt(index)));
    },
  };
}
