import { Link } from "react-router-dom";

export type RingLegendItem = {
  label: string;
  value: number | string;
  color: string;
  href?: string;
  onClick?: () => void;
};

type ProgressRingProps = {
  percent: number;
  items: RingLegendItem[];
};

export default function ProgressRing({ percent, items }: ProgressRingProps) {
  const size = 132;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#0A6AF6"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xl font-bold text-slate-900">
            {percent.toFixed(2)}%
          </span>
        </div>
      </div>
      <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {items.map((item) => {
          const content = (
            <>
              <span className="flex min-w-0 items-center gap-2 text-slate-600">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="font-semibold text-slate-800">{item.value}</span>
            </>
          );
          return (
            <li key={item.label}>
              {item.href ? (
                <Link
                  to={item.href}
                  className="-mx-1.5 flex items-center justify-between gap-2 rounded-md px-1.5 py-0.5 transition hover:bg-slate-100"
                >
                  {content}
                </Link>
              ) : item.onClick ? (
                <button
                  type="button"
                  onClick={item.onClick}
                  className="-mx-1.5 flex w-[calc(100%+0.75rem)] cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-0.5 text-left transition hover:bg-slate-100"
                >
                  {content}
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
