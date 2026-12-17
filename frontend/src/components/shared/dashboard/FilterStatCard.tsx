import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import StatCard, { type StatTone } from "@/components/shared/dashboard/StatCard";

const FILTER_RING: Record<StatTone, string> = {
  blue: "ring-blue-300",
  violet: "ring-violet-300",
  rose: "ring-rose-300",
  emerald: "ring-emerald-300",
};

type FilterStatCardProps = {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  tone: StatTone;
  active: boolean;
  onClick: () => void;
};

export default function FilterStatCard({
  label,
  value,
  hint,
  icon,
  tone,
  active,
  onClick,
}: FilterStatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "cursor-pointer rounded-2xl text-left transition",
        active && "ring-2 ring-offset-2",
        active && FILTER_RING[tone],
      )}
    >
      <StatCard
        tone={tone}
        icon={icon}
        label={label}
        value={String(value)}
        hint={hint}
      />
    </button>
  );
}
