import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import {
  DANGER_GAP,
  healthColors,
  type HealthLevel,
  type ProjectHealth,
} from "@/features/work/data/org-overview-dashboard";

type ProjectHealthChartProps = {
  projects: ProjectHealth[];
  className?: string;
};

const levels: HealthLevel[] = ["danger", "warn", "ok"];

const TOOLTIP_HALF_WIDTH = 104;
const TOOLTIP_MIN_SPACE = 80;

type HoverState = {
  id: string;
  x: number;
  top: number;
  bottom: number;
};

export default function ProjectHealthChart({
  projects,
  className,
}: ProjectHealthChartProps) {
  const { t } = useTranslation();
  const [hover, setHover] = useState<HoverState | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 400, height: 250 });
  const { width, height } = size;
  const padding = { left: 36, right: 14, top: 10, bottom: 34 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const xAt = (value: number) => padding.left + (value / 100) * innerWidth;
  const yAt = (value: number) =>
    padding.top + innerHeight - (value / 100) * innerHeight;
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width: nextWidth, height: nextHeight } = entry.contentRect;
      if (nextWidth > 0 && nextHeight > 0) {
        setSize({ width: nextWidth, height: nextHeight });
      }
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  const hovered = projects.find((item) => item.id === hover?.id);
  const dangerPolygon = [
    [DANGER_GAP, 0],
    [100, 100 - DANGER_GAP],
    [100, 0],
  ]
    .map(([x, y]) => `${xAt(x)},${yAt(y)}`)
    .join(" ");

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      <div ref={frameRef} className="relative min-h-0 flex-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="absolute inset-0 size-full"
          role="img"
        >
          <defs>
            <pattern
              id="danger-hatch"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="6"
                stroke="#fda4af"
                strokeWidth="1.5"
              />
            </pattern>
          </defs>
          {[0, 50, 100].map((tick) => (
            <g key={tick}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={yAt(tick)}
                y2={yAt(tick)}
                stroke="#e2e8f0"
                strokeDasharray="3 4"
              />
              <text
                x={padding.left - 6}
                y={yAt(tick) + 3.5}
                textAnchor="end"
                className="fill-slate-400 text-[11px]"
              >
                {tick}
              </text>
              <text
                x={xAt(tick)}
                y={height - 18}
                textAnchor="middle"
                className="fill-slate-400 text-[11px]"
              >
                {tick}
              </text>
            </g>
          ))}
          <polygon
            points={dangerPolygon}
            fill="url(#danger-hatch)"
            opacity="0.55"
          />
          <polygon points={dangerPolygon} fill="#ffe4e6" opacity="0.5" />
          <text
            x={xAt(100) - 6}
            y={yAt(0) - 8}
            textAnchor="end"
            className="fill-rose-500 text-[11px] font-semibold uppercase"
          >
            {t("pages.orgDashboard.health.dangerZone")}
          </text>
          <line
            x1={xAt(0)}
            y1={yAt(0)}
            x2={xAt(100)}
            y2={yAt(100)}
            stroke="#94a3b8"
            strokeDasharray="5 4"
          />
          <text
            x={padding.left + innerWidth / 2}
            y={height - 3}
            textAnchor="middle"
            className="fill-slate-500 text-[11px]"
          >
            {t("pages.orgDashboard.health.axisTime")}
          </text>
          <text
            x={10}
            y={padding.top + innerHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 10 ${padding.top + innerHeight / 2})`}
            className="fill-slate-500 text-[11px]"
          >
            {t("pages.orgDashboard.health.axisProgress")}
          </text>
          {projects.map((project) => {
            const radius = 5 + Math.sqrt(project.tasksTotal) * 1.1;
            const color = healthColors[project.level];
            return (
              <g
                key={project.id}
                onMouseEnter={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  setHover({
                    id: project.id,
                    x: rect.left + rect.width / 2,
                    top: rect.top,
                    bottom: rect.bottom,
                  });
                }}
                onMouseLeave={() => setHover(null)}
              >
                {project.level === "danger" && (
                  <circle
                    cx={xAt(project.elapsed)}
                    cy={yAt(project.progress)}
                    r={radius + 5}
                    fill={color}
                    opacity="0.2"
                    className="animate-pulse"
                  />
                )}
                <circle
                  cx={xAt(project.elapsed)}
                  cy={yAt(project.progress)}
                  r={radius}
                  fill={color}
                  fillOpacity="0.75"
                  stroke="#fff"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}
        </svg>
        {hovered &&
          hover &&
          createPortal(
            <div
              className={cn(
                "pointer-events-none fixed z-[1000] w-max max-w-52 -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg",
                hover.top < TOOLTIP_MIN_SPACE ? "mt-2" : "-mt-2 -translate-y-full",
              )}
              style={{
                left: Math.min(
                  Math.max(hover.x, TOOLTIP_HALF_WIDTH + 8),
                  window.innerWidth - TOOLTIP_HALF_WIDTH - 8,
                ),
                top: hover.top < TOOLTIP_MIN_SPACE ? hover.bottom : hover.top,
              }}
            >
              <p className="font-semibold text-slate-800">{hovered.name}</p>
              <p className="mt-0.5 text-slate-500">
                {t("pages.orgDashboard.health.tooltip", {
                  progress: hovered.progress,
                  elapsed: hovered.elapsed,
                })}
              </p>
            </div>,
            document.body,
          )}
      </div>
      <div className="mt-1 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1">
        {levels.map((level) => (
          <span
            key={level}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500"
          >
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: healthColors[level] }}
            />
            {t(`pages.orgDashboard.health.${level}`)}
            <span className="font-semibold text-slate-800">
              {projects.filter((item) => item.level === level).length}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
