export function formatScheduleDate(value: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

export function formatDays(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
