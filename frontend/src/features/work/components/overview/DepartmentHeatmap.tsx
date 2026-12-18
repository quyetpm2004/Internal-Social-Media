import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { DepartmentHeatRow } from "@/features/work/data/org-overview-dashboard";

type DepartmentHeatmapProps = {
  rows: DepartmentHeatRow[];
  orientation?: "rows" | "columns";
  className?: string;
  lateHref?: (row: DepartmentHeatRow) => string;
};

type HeatColumn = "late" | "idle" | "kpi";

const columns: HeatColumn[] = ["late", "idle", "kpi"];

function cellTone(value: number | null, column: HeatColumn) {
  if (value === null) return "bg-slate-50 text-slate-300";
  if (column === "kpi") {
    if (value >= 80) return "bg-emerald-100 text-emerald-700";
    if (value >= 70) return "bg-amber-100 text-amber-700";
    return "bg-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.45)]";
  }
  if (value === 0) return "bg-slate-50 text-slate-300";
  if (column === "idle") {
    return value >= 2 ? "bg-sky-500 text-white" : "bg-sky-100 text-sky-700";
  }
  return value >= 2
    ? "bg-rose-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.45)]"
    : "bg-amber-100 text-amber-700";
}

export default function DepartmentHeatmap({
  rows,
  orientation = "rows",
  className,
  lateHref,
}: DepartmentHeatmapProps) {
  const { t } = useTranslation();

  const renderCell = (
    row: DepartmentHeatRow,
    column: HeatColumn,
    sizeClass: string,
  ) => {
    const className = cn(
      "flex items-center justify-center rounded-lg text-sm font-semibold tabular-nums",
      sizeClass,
      cellTone(row[column], column),
    );
    const value = row[column] ?? "–";
    if (column === "late" && lateHref) {
      return (
        <Link
          key={row.id}
          to={lateHref(row)}
          title={t("pages.taskLookup.viewDepartment")}
          className={cn(
            className,
            "transition hover:ring-2 hover:ring-rose-300 hover:ring-offset-1",
          )}
        >
          {value}
        </Link>
      );
    }
    return (
      <span key={row.id} className={className}>
        {value}
      </span>
    );
  };

  if (orientation === "columns") {
    return (
      <div
        className={cn("grid gap-1.5", className)}
        style={{
          gridTemplateColumns: `5.5rem repeat(${rows.length}, minmax(0, 1fr))`,
        }}
      >
        <span />
        {rows.map((row) => (
          <span
            key={row.id}
            className="truncate text-center text-xs font-medium text-slate-700"
          >
            {row.name}
            <span className="ml-1 text-[11px] font-normal text-slate-400">
              {row.headcount}
            </span>
          </span>
        ))}
        {columns.map((column) => (
          <div key={column} className="contents">
            <span className="flex items-center text-xs font-medium text-slate-500">
              {t(`pages.orgDashboard.heat.${column}`)}
            </span>
            {rows.map((row) => renderCell(row, column, "h-10"))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid h-full min-h-0 grid-cols-[minmax(0,1fr)_repeat(3,3.75rem)] gap-1.5",
        className,
      )}
      style={{
        gridTemplateRows: `auto repeat(${rows.length}, minmax(0, 1fr))`,
      }}
    >
      <span />
      {columns.map((column) => (
        <span
          key={column}
          className="text-center text-[11px] font-medium text-slate-400"
        >
          {t(`pages.orgDashboard.heat.${column}`)}
        </span>
      ))}
      {rows.map((row) => (
        <div key={row.id} className="contents">
          <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-slate-700">
            <span className="truncate">{row.name}</span>
            <span className="shrink-0 text-[11px] font-normal text-slate-400">
              {row.headcount}
            </span>
          </span>
          {columns.map((column) => (
            <span key={column} className="contents">
              {renderCell(row, column, "min-h-6")}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
