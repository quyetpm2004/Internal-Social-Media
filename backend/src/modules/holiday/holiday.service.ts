import { AppError } from "@/shared/errors/app-error";
import { addDays, utcDate, vietnamIso } from "@/modules/kpi/kpi.service";
import { utcDay } from "@/modules/workload/workload-calc";
import * as holidayRepository from "@/modules/holiday/holiday.repository";
import type { CreateHolidayInput } from "@/modules/holiday/holiday.schema";

function isWeekendIso(iso: string) {
  const weekday = utcDate(iso).getUTCDay();
  return weekday === 0 || weekday === 6;
}

function weekendMessage(iso: string) {
  const [year, month, day] = iso.split("-");
  const weekday = utcDate(iso).getUTCDay() === 0 ? "chủ nhật" : "thứ 7";
  return `${day}/${month}/${year} là ${weekday}, vốn đã là ngày nghỉ cuối tuần. Nếu có nghỉ bù, hãy thêm ngày nghỉ bù bằng tay.`;
}

export async function listHolidays(year?: number) {
  const resolvedYear = year ?? Number(vietnamIso(new Date()).slice(0, 4));
  const rows = await holidayRepository.findBetween(
    utcDate(`${resolvedYear}-01-01`),
    utcDate(`${resolvedYear}-12-31`),
  );
  return {
    year: resolvedYear,
    items: rows.map((row) => ({
      id: row.id,
      date: row.date.toISOString().slice(0, 10),
      name: row.name,
    })),
  };
}

export async function createHolidays(
  actorId: number,
  input: CreateHolidayInput,
) {
  const days: string[] = [];
  for (
    let iso = input.from;
    iso <= (input.to ?? input.from);
    iso = addDays(iso, 1)
  ) {
    if (!isWeekendIso(iso)) days.push(iso);
  }
  if (days.length === 0) {
    throw new AppError(
      400,
      !input.to || input.to === input.from
        ? weekendMessage(input.from)
        : "Khoảng ngày đã chọn chỉ gồm thứ 7 và chủ nhật, vốn đã là ngày nghỉ cuối tuần.",
    );
  }
  const result = await holidayRepository.createMany(
    days.map(utcDate),
    input.name,
    actorId,
  );
  return { created: result.count, skipped: days.length - result.count };
}

export async function deleteHoliday(id: number) {
  const holiday = await holidayRepository.findById(id);
  if (!holiday) throw new AppError(404, "Không tìm thấy ngày nghỉ");
  await holidayRepository.deleteById(id);
}

export async function holidayDaySet() {
  const rows = await holidayRepository.findAllDates();
  return new Set(rows.map((row) => utcDay(row.date)));
}
