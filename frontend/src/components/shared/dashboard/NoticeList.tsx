import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type NoticeTone = "rose" | "orange" | "amber" | "slate";

export type NoticeItem = {
  id?: string | number;
  title: string;
  meta: string;
  badge?: string;
  tone: NoticeTone;
  aside?: ReactNode;
  onClick?: () => void;
};

const tones: Record<NoticeTone, string> = {
  rose: "bg-rose-50 text-rose-600",
  orange: "bg-orange-50 text-orange-600",
  amber: "bg-amber-50 text-amber-700",
  slate: "bg-slate-100 text-slate-600",
};

type NoticeListProps = {
  items: NoticeItem[];
};

export default function NoticeList({ items }: NoticeListProps) {
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((item) => (
        <li
          key={item.id ?? `${item.title}-${item.meta}`}
          className="relative flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
        >
          {item.onClick ? (
            <button
              type="button"
              onClick={item.onClick}
              className="group min-w-0 flex-1 cursor-pointer text-left after:absolute after:inset-0"
            >
              <p className="truncate text-sm font-medium text-slate-800 group-hover:text-primary">
                {item.title}
              </p>
              <p className="text-xs text-slate-400">{item.meta}</p>
            </button>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800">{item.title}</p>
              <p className="text-xs text-slate-400">{item.meta}</p>
            </div>
          )}
          {item.aside ? (
            <div className="relative z-10 shrink-0">{item.aside}</div>
          ) : null}
          {item.badge ? (
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                tones[item.tone],
              )}
            >
              {item.badge}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
