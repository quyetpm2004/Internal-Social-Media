import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { taskExtractionApi } from "@/features/project/api/task-extraction.api";
import ExtractionForm from "@/features/project/components/proposals/extraction/ExtractionForm";
import ExtractionReview from "@/features/project/components/proposals/extraction/ExtractionReview";
import type {
  ProjectMemberItem,
  ProjectWorkflowTaskType,
} from "@/features/project/types/project.type";
import type { TaskExtraction } from "@/features/project/types/task-extraction.type";
import { toastApiError } from "@/features/project-template/utils/api-error";

const POLL_INTERVAL_MS = 3000;

type ExtractionPanelProps = {
  projectId: number;
  members: ProjectMemberItem[];
  taskTypes: ProjectWorkflowTaskType[];
  onClose: () => void;
  onSubmitted: () => void;
};

const isRunning = (extraction: TaskExtraction | null | undefined) =>
  extraction?.status === "PENDING" || extraction?.status === "PROCESSING";

function todayIso() {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export default function ExtractionPanel({
  projectId,
  members,
  taskTypes,
  onClose,
  onSubmitted,
}: ExtractionPanelProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queryKey = ["task-extraction", projectId];
  const [discarding, setDiscarding] = useState(false);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey,
    queryFn: async () => (await taskExtractionApi.getCurrent(projectId)).data,
    staleTime: 0,
    refetchInterval: (query) =>
      isRunning(query.state.data) ? POLL_INTERVAL_MS : false,
  });

  const setCurrent = (extraction: TaskExtraction | null) =>
    queryClient.setQueryData(queryKey, extraction);

  const handleDiscard = async () => {
    if (!data) return;
    setDiscarding(true);
    try {
      await taskExtractionApi.discard(projectId, data.id);
      setCurrent(null);
    } catch (error) {
      toastApiError(error);
      void refetch();
    } finally {
      setDiscarding(false);
    }
  };

  const discardButton = (
    <button
      type="button"
      disabled={discarding}
      onClick={handleDiscard}
      className="h-9 cursor-pointer rounded-lg border border-rose-200 px-3 text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {t("taskExtraction.discard")}
    </button>
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-primary"
        >
          <ArrowLeft className="size-4" />
          {t("taskExtraction.back")}
        </button>
        {data?.status === "READY" && discardButton}
      </div>

      {isPending ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {t("common.processing")}
        </p>
      ) : isError && !data ? (
        <div className="py-10 text-center text-sm text-slate-500">
          <p>{t("taskExtraction.loadFailed")}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 cursor-pointer font-semibold text-primary"
          >
            {t("pages.projects.tasks.retry")}
          </button>
        </div>
      ) : data && isRunning(data) ? (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white py-12 text-center">
          <Loader2 className="mx-auto size-6 animate-spin text-primary" />
          <p className="text-sm text-slate-600">{t("taskExtraction.running")}</p>
          {discardButton}
        </div>
      ) : data?.status === "READY" ? (
        <ExtractionReview
          key={data.id}
          projectId={projectId}
          extraction={data}
          members={members}
          taskTypes={taskTypes}
          onSubmitted={() => {
            setCurrent(null);
            onSubmitted();
          }}
        />
      ) : (
        <>
          {data?.status === "FAILED" && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {data.errorMessage}
            </p>
          )}
          <ExtractionForm
            key={data?.id ?? "new"}
            projectId={projectId}
            initialText={data?.sourceText ?? ""}
            initialDate={data?.meetingDate ?? todayIso()}
            onCreated={setCurrent}
          />
        </>
      )}
    </section>
  );
}
