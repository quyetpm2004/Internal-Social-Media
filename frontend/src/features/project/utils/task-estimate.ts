export const MIN_ESTIMATED_MINUTES = 15;
export const MAX_ESTIMATED_MINUTES = 1_000_000;

export function parseRequiredEstimate(
  value: string,
): number | "required" | "invalid" | "tooSmall" {
  const trimmed = value.trim();
  if (!trimmed) return "required";
  if (!/^\d+$/.test(trimmed)) return "invalid";
  const minutes = Number(trimmed);
  if (minutes > MAX_ESTIMATED_MINUTES) return "invalid";
  if (minutes < MIN_ESTIMATED_MINUTES) return "tooSmall";
  return minutes;
}

export const ESTIMATE_ERROR_KEYS = {
  required: "pages.projects.tasks.form.estimateRequired",
  invalid: "pages.projects.tasks.form.estimateInvalid",
  tooSmall: "pages.projects.tasks.form.estimateTooSmall",
} as const;
