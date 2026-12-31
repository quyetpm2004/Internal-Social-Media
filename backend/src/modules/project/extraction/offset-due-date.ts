import { addDays } from "./model-prompt";

const NUMBER_WORDS: Record<string, number> = {
  một: 1,
  hai: 2,
  ba: 3,
  bốn: 4,
  năm: 5,
  sáu: 6,
  bảy: 7,
  tám: 8,
  chín: 9,
  mười: 10,
};

const WORD_START = "(?<![\\p{L}\\p{N}_])";
const WORD_END = "(?![\\p{L}\\p{N}_])";

const OFFSET_PATTERN = new RegExp(
  `${WORD_START}(?:(\\d{1,3}|${Object.keys(NUMBER_WORDS).join("|")}) (ngày|tuần) nữa` +
    `|trong (?:vòng )?(\\d{1,3}) (ngày|tuần)(?! (?:qua|vừa qua|gần đây|trước|đầu)${WORD_END}))${WORD_END}`,
  "gu",
);
const OTHER_DEADLINE_PATTERN = new RegExp(
  `${WORD_START}(?:chậm nhất|muộn nhất|trước)${WORD_END}`,
  "u",
);
const START_PATTERN = new RegExp(`${WORD_START}bắt đầu(?: từ| sau)? $`, "u");

export function offsetDueDate(evidence: string, meetingDate: string) {
  const text = evidence.normalize("NFC").toLowerCase().replace(/\s+/g, " ");
  const matches = [...text.matchAll(OFFSET_PATTERN)];
  if (matches.length !== 1 || OTHER_DEADLINE_PATTERN.test(text)) return null;

  const [match] = matches;
  if (START_PATTERN.test(text.slice(0, match.index))) return null;

  const amountText = match[1] ?? match[3];
  const unit = match[2] ?? match[4];
  const amount = NUMBER_WORDS[amountText] ?? Number(amountText);
  return addDays(meetingDate, amount * (unit === "tuần" ? 7 : 1));
}
