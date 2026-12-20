import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import ConfirmModal from "@/components/common/ConfirmModal";
import DepartmentPageHeader from "@/features/department/components/DepartmentPageHeader";
import { toastApiError } from "@/features/project-template/utils/api-error";
import { holidayApi } from "@/features/holiday/api/holiday.api";
import type { Holiday } from "@/features/holiday/types/holiday.type";

type Loaded = { key: string; items: Holiday[]; failed: boolean } | null;

type HolidayGroup = { name: string; items: Holiday[] };

type PendingDelete = { title: string; ids: number[] } | null;

const FIXED_HOLIDAYS = [
  { monthDay: "01-01", nameKey: "newYear" },
  { monthDay: "04-30", nameKey: "reunification" },
  { monthDay: "05-01", nameKey: "labour" },
  { monthDay: "09-02", nameKey: "national" },
  { monthDay: "11-24", nameKey: "culture" },
] as const;

const inputClass =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-primary";

function isWeekend(iso: string) {
  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return weekday === 0 || weekday === 6;
}

function groupByName(items: Holiday[]): HolidayGroup[] {
  const groups = new Map<string, Holiday[]>();
  for (const item of items) {
    groups.set(item.name, [...(groups.get(item.name) ?? []), item]);
  }
  return [...groups.entries()]
    .map(([name, list]) => ({ name, items: list }))
    .sort((a, b) => a.items[0].date.localeCompare(b.items[0].date));
}

export default function HolidaysPage() {
  const { t, i18n } = useTranslation();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState<Loaded>(null);
  const [name, setName] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [deleting, setDeleting] = useState(false);

  const requestKey = `${year}|${version}`;

  useEffect(() => {
    let cancelled = false;
    holidayApi
      .list(year)
      .then((response) => {
        if (!cancelled) {
          setLoaded({
            key: requestKey,
            items: response.data.items,
            failed: false,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: requestKey, items: [], failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [year, requestKey]);

  const ready = loaded?.key === requestKey;
  const items = useMemo(() => (ready ? loaded.items : []), [ready, loaded]);
  const groups = useMemo(() => groupByName(items), [items]);

  const dayLabel = (iso: string) =>
    new Intl.DateTimeFormat(i18n.language, {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      timeZone: "UTC",
    }).format(new Date(`${iso}T00:00:00Z`));

  const reload = () => setVersion((value) => value + 1);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !from) return;
    if ((!to || to === from) && isWeekend(from)) {
      toast.warning(
        t("pages.holidays.weekendSingle", {
          date: `${dayLabel(from)}/${from.slice(0, 4)}`,
        }),
      );
      return;
    }
    setSaving(true);
    try {
      const response = await holidayApi.create({
        name: name.trim(),
        from,
        to: to || undefined,
      });
      const { created, skipped } = response.data;
      toast.success(t("pages.holidays.created", { count: created, skipped }));
      setName("");
      setFrom("");
      setTo("");
      if (from.slice(0, 4) !== String(year)) {
        setYear(Number(from.slice(0, 4)));
      } else {
        reload();
      }
    } catch (error) {
      toastApiError(error);
    } finally {
      setSaving(false);
    }
  };

  const handleSuggest = async () => {
    const existing = new Set(items.map((item) => item.date));
    const candidates = FIXED_HOLIDAYS.filter(
      (holiday) => !existing.has(`${year}-${holiday.monthDay}`),
    );
    const onWeekend = candidates.filter((holiday) =>
      isWeekend(`${year}-${holiday.monthDay}`),
    );
    const missing = candidates.filter(
      (holiday) => !isWeekend(`${year}-${holiday.monthDay}`),
    );
    if (onWeekend.length > 0) {
      toast.warning(
        t("pages.holidays.weekendSkipped", {
          dates: onWeekend
            .map(
              (holiday) =>
                `${t(`pages.holidays.fixed.${holiday.nameKey}`)} (${dayLabel(`${year}-${holiday.monthDay}`)})`,
            )
            .join(", "),
        }),
        { duration: 8000 },
      );
    }
    if (missing.length === 0) {
      if (onWeekend.length > 0) return;
      toast.info(t("pages.holidays.suggestNone"));
      return;
    }
    setSaving(true);
    let created = 0;
    for (const holiday of missing) {
      const date = `${year}-${holiday.monthDay}`;
      try {
        const response = await holidayApi.create({
          from: date,
          name: t(`pages.holidays.fixed.${holiday.nameKey}`),
        });
        created += response.data.created;
      } catch {
        continue;
      }
    }
    setSaving(false);
    toast.success(t("pages.holidays.suggestDone", { count: created }));
    reload();
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await Promise.all(pendingDelete.ids.map((id) => holidayApi.remove(id)));
      toast.success(t("pages.holidays.deleted"));
      setPendingDelete(null);
      reload();
    } catch (error) {
      toastApiError(error);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="@container space-y-4 px-4 py-5 sm:px-6 sm:py-6">
      <DepartmentPageHeader
        icon={CalendarOff}
        title={t("pages.holidays.title")}
        subtitle={t("pages.holidays.subtitle")}
        actions={
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setYear((value) => value - 1)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label={t("pages.holidays.prevYear")}
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="w-14 text-center text-sm font-semibold text-slate-800 tabular-nums">
              {year}
            </span>
            <button
              type="button"
              onClick={() => setYear((value) => value + 1)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label={t("pages.holidays.nextYear")}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        }
      />

      <div className="grid gap-4 @3xl:grid-cols-[320px_1fr]">
        <form
          onSubmit={handleSubmit}
          className="flex h-fit flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            {t("pages.holidays.addTitle")}
          </h3>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
            {t("pages.holidays.name")}
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              placeholder={t("pages.holidays.namePlaceholder")}
              className={inputClass}
            />
          </label>
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
              {t("pages.holidays.from")}
              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
              {t("pages.holidays.to")}
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => setTo(event.target.value)}
                className={inputClass}
              />
            </label>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {t("pages.holidays.rangeHint")}
          </p>
          <button
            type="submit"
            disabled={saving || !name.trim() || !from}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            {t("pages.holidays.add")}
          </button>
          <button
            type="button"
            onClick={handleSuggest}
            disabled={saving || !ready}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="size-4 text-amber-500" />
            {t("pages.holidays.suggest", { year })}
          </button>
        </form>

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {t("pages.holidays.listTitle", { year })}
            </h3>
            {ready && (
              <span className="text-xs text-slate-500">
                {t("pages.holidays.total", { count: items.length })}
              </span>
            )}
          </div>

          {!ready ? (
            <p className="py-10 text-center text-sm text-slate-500">
              {t("common.processing")}
            </p>
          ) : loaded.failed ? (
            <p className="py-10 text-center text-sm text-rose-500">
              {t("pages.holidays.loadFailed")}
            </p>
          ) : groups.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              {t("pages.holidays.empty", { year })}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {groups.map((group) => (
                <li key={group.name} className="flex flex-col gap-2 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800">
                      {group.name}
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        {t("pages.holidays.days", {
                          count: group.items.length,
                        })}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          title: group.name,
                          ids: group.items.map((item) => item.id),
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={t("pages.holidays.deleteGroup")}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((item) => (
                      <span
                        key={item.id}
                        className="inline-flex items-center gap-1 rounded-full bg-rose-50 py-0.5 pr-1 pl-2.5 text-xs font-medium text-rose-700"
                      >
                        {dayLabel(item.date)}
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              title: `${group.name} · ${dayLabel(item.date)}`,
                              ids: [item.id],
                            })
                          }
                          className="rounded-full p-0.5 hover:bg-rose-100"
                          aria-label={t("pages.holidays.deleteDay")}
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmModal
        open={pendingDelete !== null}
        title={t("pages.holidays.deleteTitle")}
        description={t("pages.holidays.deleteDescription", {
          name: pendingDelete?.title ?? "",
          count: pendingDelete?.ids.length ?? 0,
        })}
        confirmText={t("pages.holidays.deleteConfirm")}
        cancelText={t("common.cancel")}
        loading={deleting}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </main>
  );
}
