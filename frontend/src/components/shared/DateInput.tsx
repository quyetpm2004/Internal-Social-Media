import { useRef, useState, type ChangeEvent } from "react";
import { CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";
import Input from "@/components/shared/Input";
import { cn } from "@/lib/utils";

type DateInputProps = {
  value: string;
  onChange: (isoDate: string) => void;
  name?: string;
  id?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  pickerLabel?: string;
  className?: string;
  wrapperClassName?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  onBlur?: () => void;
};

const PLACEHOLDER = "dd/mm/yyyy";

const pad = (value: number) => String(value).padStart(2, "0");

const isoToDisplay = (iso: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
};

const maskDigits = (digits: string) =>
  [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)]
    .filter(Boolean)
    .join("/");

const digitsToIso = (digits: string) => {
  if (digits.length !== 8) return null;

  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const date = new Date(year, month - 1, day);

  if (
    year < 1000 ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return `${year}-${pad(month)}-${pad(day)}`;
};

const isWithinRange = (iso: string, min?: string, max?: string) =>
  (!min || iso >= min) && (!max || iso <= max);

export default function DateInput({
  value,
  onChange,
  name,
  id,
  min,
  max,
  disabled,
  pickerLabel,
  className,
  wrapperClassName,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  onBlur,
}: DateInputProps) {
  const { t } = useTranslation();
  const pickerLabelText = pickerLabel ?? t("common.pickDate");
  const pickerRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => isoToDisplay(value));
  const [syncedValue, setSyncedValue] = useState(value);

  if (value !== syncedValue) {
    setSyncedValue(value);
    setText(isoToDisplay(value));
  }

  const handleTextChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
    setText(maskDigits(digits));

    if (digits.length === 0) {
      setSyncedValue("");
      onChange("");
      return;
    }

    const iso = digitsToIso(digits);
    if (iso && isWithinRange(iso, min, max)) {
      setSyncedValue(iso);
      onChange(iso);
    }
  };

  const handleBlur = () => {
    setText(isoToDisplay(value));
    onBlur?.();
  };

  const handlePickerChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker) return;

    try {
      picker.showPicker();
    } catch {
      picker.focus();
    }
  };

  return (
    <div className={cn("relative", wrapperClassName)}>
      <Input
        id={id}
        name={name}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={PLACEHOLDER}
        value={text}
        onChange={handleTextChange}
        onBlur={handleBlur}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid || undefined}
        className={cn(className, "pr-9")}
      />
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={value}
        min={min}
        max={max}
        onChange={handlePickerChange}
        disabled={disabled}
        className="pointer-events-none absolute right-0 bottom-0 h-0 w-0 opacity-0"
      />
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        aria-label={pickerLabelText}
        title={pickerLabelText}
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-slate-400 transition-colors hover:text-slate-600 disabled:cursor-not-allowed"
      >
        <CalendarDays size={16} />
      </button>
    </div>
  );
}
