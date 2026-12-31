import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { FileUp, Loader2, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import DateInput from "@/components/shared/DateInput";
import Field from "@/components/shared/Field";
import Textarea from "@/components/shared/Textarea";
import { taskExtractionApi } from "@/features/project/api/task-extraction.api";
import type { TaskExtraction } from "@/features/project/types/task-extraction.type";
import { toastApiError } from "@/features/project-template/utils/api-error";

const MAX_SOURCE_LENGTH = 20_000;

type ExtractionFormProps = {
  projectId: number;
  initialText: string;
  initialDate: string;
  onCreated: (extraction: TaskExtraction) => void;
};

export default function ExtractionForm({
  projectId,
  initialText,
  initialDate,
  onCreated,
}: ExtractionFormProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(initialText);
  const [meetingDate, setMeetingDate] = useState(initialDate);
  const [reading, setReading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = reading || submitting;

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setReading(true);
    try {
      const response = await taskExtractionApi.readFile(projectId, file);
      setText(response.data.text);
    } catch (error) {
      toastApiError(error);
    } finally {
      setReading(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !text.trim() || !meetingDate) return;
    setSubmitting(true);
    try {
      const response = await taskExtractionApi.create(projectId, {
        sourceText: text,
        meetingDate,
      });
      onCreated(response.data);
    } catch (error) {
      toastApiError(error);
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field
          label={t("taskExtraction.meetingDate")}
          htmlFor="extraction-date"
          required
        >
          <DateInput
            id="extraction-date"
            value={meetingDate}
            onChange={setMeetingDate}
          />
        </Field>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.docx"
          className="hidden"
          onChange={handleFile}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {reading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <FileUp className="size-4" />
          )}
          {t("taskExtraction.chooseFile")}
        </button>
      </div>

      <Field
        label={t("taskExtraction.source")}
        htmlFor="extraction-text"
        required
      >
        <Textarea
          id="extraction-text"
          rows={14}
          value={text}
          maxLength={MAX_SOURCE_LENGTH}
          disabled={busy}
          placeholder={t("taskExtraction.sourcePlaceholder")}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-slate-500">
          {text.length}/{MAX_SOURCE_LENGTH}
        </span>
        <button
          type="submit"
          disabled={busy || !text.trim() || !meetingDate}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
          {t("taskExtraction.extract")}
        </button>
      </div>
    </form>
  );
}
