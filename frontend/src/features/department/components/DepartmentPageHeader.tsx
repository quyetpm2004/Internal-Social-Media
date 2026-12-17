import { Building2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type DepartmentPageHeaderProps = {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  departmentName?: string;
  actions?: ReactNode;
};

export default function DepartmentPageHeader({
  icon: Icon,
  title,
  subtitle,
  departmentName,
  actions,
}: DepartmentPageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 @3xl:flex-row @3xl:items-start @3xl:justify-between">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            {departmentName ? (
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary/15 bg-primary/5 px-2.5 py-0.5 text-xs font-semibold text-primary">
                <Building2 className="size-3.5 shrink-0" />
                <span className="truncate">{departmentName}</span>
              </span>
            ) : null}
            {subtitle ? (
              <p className="text-sm text-slate-500">{subtitle}</p>
            ) : null}
          </div>
        </div>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}
