import type { ExtractionInput } from "./extraction.types";

const WEEKDAY_NAMES = [
  "Thứ Hai/Monday",
  "Thứ Ba/Tuesday",
  "Thứ Tư/Wednesday",
  "Thứ Năm/Thursday",
  "Thứ Sáu/Friday",
  "Thứ Bảy/Saturday",
  "Chủ Nhật/Sunday",
];

export function addDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekLine(label: string, monday: string) {
  const days = WEEKDAY_NAMES.map((name, index) => `${name} ${addDays(monday, index)}`);
  return `${label}: ${days.join(", ")}`;
}

export function buildPrompt(input: ExtractionInput) {
  const weekday =
    (new Date(`${input.meetingDate}T00:00:00.000Z`).getUTCDay() + 6) % 7;
  const monday = addDays(input.meetingDate, -weekday);

  return [
    `Ngày họp: ${input.meetingDate} (${WEEKDAY_NAMES[weekday]})`,
    weekLine("Tuần này", monday),
    weekLine("Tuần sau", addDays(monday, 7)),
    "Thành viên:",
    ...input.members.map((member) => `- ${member.name} (${member.role})`),
    ...(input.taskTypes.length > 0
      ? [`Loại task: ${input.taskTypes.join(", ")}`]
      : []),
    "",
    "Biên bản:",
    input.text,
    "",
    "Trích xuất công việc dưới dạng JSON.",
  ].join("\n");
}
