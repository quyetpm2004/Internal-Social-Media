import type { PollInput, PollSummary } from "@/types/poll.type";
import type { EventInput, EventSummary } from "@/types/event.type";

export const isPollValid = (value: PollInput) =>
  value.question.trim().length > 0 &&
  value.options.filter((option) => option.trim().length > 0).length >= 2;

export const isEventValid = (value: EventInput) => {
  if (!value.title.trim() || !value.startAt) return false;
  const start = new Date(value.startAt);
  if (Number.isNaN(start.getTime())) return false;
  if (value.endAt) {
    const end = new Date(value.endAt);
    if (Number.isNaN(end.getTime()) || end < start) return false;
  }
  return true;
};

const toLocalInputValue = (iso: string) => {
  const date = new Date(iso);
  const tzOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
};

export const eventToInput = (value: EventSummary): EventInput => ({
  title: value.title,
  description: value.description ?? "",
  startAt: toLocalInputValue(value.startAt),
  endAt: value.endAt ? toLocalInputValue(value.endAt) : undefined,
  location: value.location ?? "",
});

export const pollToInput = (value: PollSummary): PollInput => ({
  question: value.question,
  options: value.options.map((option) => option.label),
  allowMultiple: value.allowMultiple,
});

export const buildPollUpdate = (poll: PollSummary, input: PollInput) => {
  const usedOptionIds = new Set<number>();
  const options = input.options
    .map((label) => label.trim())
    .filter((label) => label.length > 0)
    .map((label, index) => {
      const matchedByLabel = poll.options.find(
        (option) => option.label === label && !usedOptionIds.has(option.id),
      );
      const matchedByIndex = poll.options[index];
      const matched =
        matchedByLabel ??
        (matchedByIndex && !usedOptionIds.has(matchedByIndex.id)
          ? matchedByIndex
          : undefined);

      if (matched) {
        usedOptionIds.add(matched.id);
      }

      return {
        ...(matched ? { id: matched.id } : {}),
        label,
      };
    });

  return {
    question: input.question.trim(),
    options,
    allowMultiple: input.allowMultiple,
  };
};

export const buildEventUpdate = (input: EventInput): EventInput => ({
  title: input.title.trim(),
  description: input.description?.trim() || undefined,
  startAt: new Date(input.startAt).toISOString(),
  endAt: input.endAt ? new Date(input.endAt).toISOString() : undefined,
  location: input.location?.trim() || undefined,
});
