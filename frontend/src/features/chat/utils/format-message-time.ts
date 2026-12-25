import i18n from "@/i18n";
import { getDateLocale } from "@/utils/date-locale";

export const formatMessageTime = (iso: string): string => {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString(getDateLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
};

export const formatConversationListTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();

  const isSameDay = date.toDateString() === now.toDateString();
  if (isSameDay) {
    return date.toLocaleTimeString(getDateLocale(), {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return i18n.t("common.yesterday");
  }

  const diffDays = Math.floor(
    (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays < 7) {
    return date.toLocaleDateString(getDateLocale(), { weekday: "long" });
  }

  return date.toLocaleDateString(getDateLocale(), {
    day: "2-digit",
    month: "2-digit",
  });
};

export const formatMessageDateLabel = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString(getDateLocale(), {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

export const groupMessagesByDate = <T extends { createdAt: string }>(
  messages: T[],
): { dateLabel: string; messages: T[] }[] => {
  const groups: { dateLabel: string; messages: T[] }[] = [];

  messages.forEach((message) => {
    const label = formatMessageDateLabel(message.createdAt);
    const lastGroup = groups[groups.length - 1];

    if (lastGroup && lastGroup.dateLabel === label) {
      lastGroup.messages.push(message);
    } else {
      groups.push({ dateLabel: label, messages: [message] });
    }
  });

  return groups;
};
