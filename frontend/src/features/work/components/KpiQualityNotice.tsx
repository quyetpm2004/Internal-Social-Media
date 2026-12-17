import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

type KpiQualityNoticeProps = {
  available: boolean;
  className?: string;
};

export default function KpiQualityNotice({
  available,
  className,
}: KpiQualityNoticeProps) {
  const { t } = useTranslation();
  if (available) return null;

  return (
    <p
      className={cn(
        "flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700",
        className,
      )}
    >
      <AlertTriangle className="mt-px size-3.5 shrink-0" />
      {t("pages.kpi.qualityUnavailable")}
    </p>
  );
}
