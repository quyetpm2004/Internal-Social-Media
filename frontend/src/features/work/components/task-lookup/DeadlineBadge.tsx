import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { TaskLookupItem } from "@/features/work/types/work.type";

function daysBetween(fromIso: string, toIso: string) {
  const from = new Date(`${fromIso}T00:00:00.000Z`).getTime();
  const to = new Date(`${toIso}T00:00:00.000Z`).getTime();
  return Math.round((to - from) / 86_400_000);
}

function lateTone(days: number) {
  if (days > 7) return "bg-rose-100 text-rose-700";
  if (days > 3) return "bg-rose-50 text-rose-600";
  return "bg-amber-50 text-amber-700";
}

type DeadlineBadgeProps = {
  task: TaskLookupItem;
  today: string;
};

export default function DeadlineBadge({ task, today }: DeadlineBadgeProps) {
  const { t } = useTranslation();
  const category = task.status.category;

  let label: string;
  let tone: string;

  if (category === "CANCELLED" || !task.dueDate) {
    label = t("pages.taskLookup.deadline.none");
    tone = "bg-slate-50 text-slate-400";
  } else if (category === "DONE") {
    if (task.lateDays > 0) {
      label = t("pages.taskLookup.deadline.doneLate", {
        count: task.lateDays,
      });
      tone = lateTone(task.lateDays);
    } else {
      label = t("pages.taskLookup.deadline.onTime");
      tone = "bg-emerald-50 text-emerald-700";
    }
  } else if (task.lateDays > 0) {
    label = t("pages.taskLookup.deadline.late", { count: task.lateDays });
    tone = lateTone(task.lateDays);
  } else if (task.dueDate === today) {
    label = t("pages.taskLookup.deadline.today");
    tone = "bg-violet-50 text-violet-700";
  } else {
    label = t("pages.taskLookup.deadline.left", {
      count: daysBetween(today, task.dueDate),
    });
    tone = "bg-slate-100 text-slate-600";
  }

  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        tone,
      )}
    >
      {label}
    </span>
  );
}
