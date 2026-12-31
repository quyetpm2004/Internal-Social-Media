import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { taskExtractionApi } from "@/features/project/api/task-extraction.api";
import ExtractionDraftCard from "@/features/project/components/proposals/extraction/ExtractionDraftCard";
import type {
  ProjectMemberItem,
  ProjectWorkflowTaskType,
} from "@/features/project/types/project.type";
import type { TaskExtraction } from "@/features/project/types/task-extraction.type";
import {
  emptyDraft,
  toEditableDraft,
  toProposalPayload,
  validateDraft,
  type EditableDraft,
} from "@/features/project/utils/extraction-draft";
import { toastApiError } from "@/features/project-template/utils/api-error";

const MAX_ITEMS = 50;

type ExtractionReviewProps = {
  projectId: number;
  extraction: TaskExtraction;
  members: ProjectMemberItem[];
  taskTypes: ProjectWorkflowTaskType[];
  onSubmitted: () => void;
};

export default function ExtractionReview({
  projectId,
  extraction,
  members,
  taskTypes,
  onSubmitted,
}: ExtractionReviewProps) {
  const { t } = useTranslation();
  const [drafts, setDrafts] = useState<EditableDraft[]>(() =>
    extraction.drafts.map(toEditableDraft),
  );
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingKeys, setUploadingKeys] = useState<string[]>([]);
  const selected = drafts.filter((draft) => draft.selected);

  const patch = (key: string, partial: Partial<EditableDraft>) =>
    setDrafts((current) =>
      current.map((item) => (item.key === key ? { ...item, ...partial } : item)),
    );

  const setUploading = (key: string, uploading: boolean) =>
    setUploadingKeys((current) => {
      if (current.includes(key) === uploading) return current;
      return uploading
        ? [...current, key]
        : current.filter((item) => item !== key);
    });

  const handleSubmit = async () => {
    const invalid = selected.some(
      (draft) => Object.keys(validateDraft(draft)).length > 0,
    );
    if (invalid) {
      setShowErrors(true);
      toast.error(t("taskExtraction.fixErrors"));
      return;
    }
    setSubmitting(true);
    try {
      const response = await taskExtractionApi.submit(
        projectId,
        extraction.id,
        selected.map(toProposalPayload),
      );
      toast.success(
        t("taskExtraction.submitted", { total: response.data.count }),
      );
      onSubmitted();
    } catch (error) {
      toastApiError(error);
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      {extraction.errorMessage && (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700"
        >
          {t("taskExtraction.incomplete")}
        </p>
      )}
      <p className="text-sm text-slate-600">
        {drafts.length === 0
          ? t("taskExtraction.empty")
          : t("taskExtraction.reviewHint")}
      </p>
      <ul className="space-y-3">
        {drafts.map((draft) => (
          <ExtractionDraftCard
            key={draft.key}
            draft={draft}
            errors={showErrors && draft.selected ? validateDraft(draft) : {}}
            members={members}
            taskTypes={taskTypes}
            onChange={(partial) => patch(draft.key, partial)}
            onUploadingChange={(uploading) =>
              setUploading(draft.key, uploading)
            }
          />
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={submitting || drafts.length >= MAX_ITEMS}
          onClick={() => setDrafts((current) => [...current, emptyDraft()])}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus className="size-4" />
          {t("taskExtraction.addDraft")}
        </button>
        <button
          type="button"
          disabled={
            submitting || uploadingKeys.length > 0 || selected.length === 0
          }
          onClick={handleSubmit}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting && <Loader2 className="size-4 animate-spin" />}
          {t("taskExtraction.submit", { total: selected.length })}
        </button>
      </div>
    </div>
  );
}
