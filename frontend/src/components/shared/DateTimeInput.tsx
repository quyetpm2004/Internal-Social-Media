import { useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import DateInput from "@/components/shared/DateInput";
import Input from "@/components/shared/Input";
import { cn } from "@/lib/utils";

type DateTimeInputProps = {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  disabled?: boolean;
  pickerLabel?: string;
  timeLabel?: string;
  className?: string;
};

const splitValue = (value: string) => {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  return match ? { date: match[1], time: match[2] } : { date: "", time: "" };
};

const maskTime = (digits: string) =>
  digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2, 4)}` : digits;

const isValidTime = (time: string) => {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  return Boolean(match && Number(match[1]) < 24 && Number(match[2]) < 60);
};

export default function DateTimeInput({
  value,
  onChange,
  id,
  disabled,
  pickerLabel,
  timeLabel,
  className,
}: DateTimeInputProps) {
  const { t } = useTranslation();
  const [date, setDate] = useState(() => splitValue(value).date);
  const [time, setTime] = useState(() => splitValue(value).time);
  const [syncedValue, setSyncedValue] = useState(value);

  if (value !== syncedValue) {
    const parts = splitValue(value);
    setSyncedValue(value);
    setDate(parts.date);
    setTime(parts.time);
  }

  const emit = (nextDate: string, nextTime: string) => {
    const next =
      nextDate && isValidTime(nextTime) ? `${nextDate}T${nextTime}` : "";
    setSyncedValue(next);
    onChange(next);
  };

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    emit(nextDate, time);
  };

  const handleTimeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextTime = maskTime(e.target.value.replace(/\D/g, "").slice(0, 4));
    setTime(nextTime);
    emit(date, nextTime);
  };

  const handleTimeBlur = () => {
    if (!isValidTime(time)) setTime(splitValue(value).time);
  };

  return (
    <div className="flex gap-2">
      <DateInput
        id={id}
        value={date}
        onChange={handleDateChange}
        disabled={disabled}
        pickerLabel={pickerLabel}
        className={className}
        wrapperClassName="min-w-0 flex-1"
      />
      <Input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="HH:mm"
        aria-label={timeLabel ?? t("common.timeOfDay")}
        value={time}
        onChange={handleTimeChange}
        onBlur={handleTimeBlur}
        disabled={disabled}
        className={cn(className, "w-20 shrink-0 text-center")}
      />
    </div>
  );
}
