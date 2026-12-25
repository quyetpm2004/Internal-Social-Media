import i18n from "@/i18n";

export const getDateLocale = (): string =>
  i18n.language?.startsWith("en") ? "en-GB" : "vi-VN";

export const formatShortDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString(getDateLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};
