import { useEffect, useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import Modal from "@/components/shared/Modal";
import { taskProposalApi } from "@/features/project/api/task-proposal.api";
import ProposalFormModal from "@/features/project/components/proposals/ProposalFormModal";
import ProposalReviewModal from "@/features/project/components/proposals/ProposalReviewModal";
import ExtractionPanel from "@/features/project/components/proposals/extraction/ExtractionPanel";
import { useProjectTaskContext } from "@/features/project/hooks/useProjectTaskContext";
import type {
  TaskProposal,
  TaskProposalStatus,
} from "@/features/project/types/task-proposal.type";
import { formatProjectDate } from "@/features/project/utils/project-date";
import { toastApiError } from "@/features/project-template/utils/api-error";
import { cn } from "@/lib/utils";

type ProposalsPanelProps = {
  projectId: number;
  createSignal: number;
  onOpenTask: (taskId: number) => void;
};

type StatusFilter = TaskProposalStatus | "ALL";

const FILTERS: StatusFilter[] = ["ALL", "PENDING", "APPROVED", "REJECTED"];

const STATUS_TONE: Record<TaskProposalStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-rose-50 text-rose-700",
};

export default function ProposalsPanel({
  projectId,
  createSignal,
  onOpenTask,
}: ProposalsPanelProps) {
  const { t, i18n } = useTranslation();
  const { context } = useProjectTaskContext(projectId);

  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [proposals, setProposals] = useState<TaskProposal[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [editor, setEditor] = useState<TaskProposal | "create" | null>(null);
  const [reviewing, setReviewing] = useState<TaskProposal | null>(null);
  const [withdrawing, setWithdrawing] = useState<TaskProposal | null>(null);
  const [handledSignal, setHandledSignal] = useState(0);
  const [extracting, setExtracting] = useState(false);

  if (createSignal !== handledSignal) {
    setHandledSignal(createSignal);
    setExtracting(false);
    setEditor("create");
  }

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await taskProposalApi.list(
          projectId,
          filter === "ALL" ? undefined : filter,
        );
        if (cancelled) return;
        setProposals(response.data);
        setLoadFailed(false);
      } catch {
        if (!cancelled) setLoadFailed(true);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [projectId, filter, reloadKey]);

  const reload = () => setReloadKey((value) => value + 1);

  const handleWithdraw = async () => {
    if (!withdrawing) return;
    try {
      await taskProposalApi.withdraw(projectId, withdrawing.id);
      toast.success(t("taskProposal.withdrawn"));
      setWithdrawing(null);
      reload();
    } catch (error) {
      toastApiError(error);
    }
  };

  if (extracting && context) {
    return (
      <ExtractionPanel
        projectId={projectId}
        members={context.members}
        taskTypes={context.taskTypes}
        onClose={() => setExtracting(false)}
        onSubmitted={() => {
          setExtracting(false);
          reload();
        }}
      />
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={cn(
                "h-8 cursor-pointer rounded-full px-3 text-xs font-semibold",
                filter === item
                  ? "bg-primary text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200",
              )}
            >
              {item === "ALL"
                ? t("taskProposal.filterAll")
                : t(`taskProposal.status.${item}`)}
            </button>
          ))}
        </div>
        {context?.isMember && (
          <div className="flex flex-wrap gap-2">
            {context.taskExtractionEnabled && (
              <button
                type="button"
                onClick={() => setExtracting(true)}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Sparkles className="size-4" />
                {t("taskExtraction.open")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditor("create")}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90"
            >
              <Plus className="size-4" />
              {t("taskProposal.create")}
            </button>
          </div>
        )}
      </div>

      {loadFailed ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {t("taskProposal.loadFailed")}
        </p>
      ) : proposals === null ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {t("common.processing")}
        </p>
      ) : proposals.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          {t("taskProposal.empty")}
        </p>
      ) : (
        <ul className="space-y-3">
          {proposals.map((proposal) => (
            <li
              key={proposal.id}
              className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {proposal.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {t("taskProposal.proposer")}:{" "}
                    {proposal.proposer?.fullName ?? "—"} ·{" "}
                    {t("taskProposal.createdAt")}:{" "}
                    {formatProjectDate(proposal.createdAt, i18n.language)}
                    {proposal.proposedAssignee
                      ? ` · ${t("taskProposal.proposedAssignee")}: ${proposal.proposedAssignee.fullName}`
                      : ""}
                    {proposal.proposedReviewer
                      ? ` · ${t("taskProposal.proposedReviewer")}: ${proposal.proposedReviewer.fullName}`
                      : ""}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-semibold",
                    STATUS_TONE[proposal.status],
                  )}
                >
                  {t(`taskProposal.status.${proposal.status}`)}
                </span>
              </div>

              <p className="text-xs text-slate-500">
                {t(`pages.projects.tasks.priority.${proposal.priority}`)}
                {proposal.startDate
                  ? ` · ${formatProjectDate(proposal.startDate, i18n.language)}`
                  : ""}
                {proposal.dueDate
                  ? ` → ${formatProjectDate(proposal.dueDate, i18n.language)}`
                  : ""}
                {proposal.estimatedMinutes != null
                  ? ` · ${proposal.estimatedMinutes} ${t("workload.minutesShort")}`
                  : ""}
              </p>

              {proposal.status === "REJECTED" && proposal.rejectReason && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {t("taskProposal.rejectedReason")}: {proposal.rejectReason}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {proposal.canReview && context && (
                  <button
                    type="button"
                    onClick={() => setReviewing(proposal)}
                    className="h-9 cursor-pointer rounded-lg bg-primary px-3 text-sm font-semibold text-white hover:bg-primary/90"
                  >
                    {t("taskProposal.review")}
                  </button>
                )}
                {proposal.canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditor(proposal)}
                      className="h-9 cursor-pointer rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {t("taskProposal.edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setWithdrawing(proposal)}
                      className="h-9 cursor-pointer rounded-lg border border-rose-200 px-3 text-sm font-medium text-rose-600 hover:bg-rose-50"
                    >
                      {t("taskProposal.withdraw")}
                    </button>
                  </>
                )}
                {proposal.status === "APPROVED" && proposal.taskId != null && (
                  <button
                    type="button"
                    onClick={() => onOpenTask(proposal.taskId as number)}
                    className="h-9 cursor-pointer rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {t("taskProposal.openTask")}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editor !== null && context && (
        <ProposalFormModal
          key={editor === "create" ? "create" : editor.id}
          projectId={projectId}
          members={context.members}
          taskTypes={context.taskTypes}
          proposal={editor === "create" ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={reload}
        />
      )}

      {reviewing && context && (
        <ProposalReviewModal
          key={reviewing.id}
          projectId={projectId}
          proposal={reviewing}
          workflows={context.workflows}
          taskTypes={context.taskTypes}
          roles={context.roles}
          members={context.members}
          onClose={() => setReviewing(null)}
          onDone={reload}
        />
      )}

      <Modal
        open={withdrawing != null}
        onClose={() => setWithdrawing(null)}
        title={t("taskProposal.withdraw")}
        description={t("taskProposal.withdrawConfirm")}
        variant="danger"
        confirmText={t("taskProposal.withdraw")}
        onConfirm={handleWithdraw}
      />
    </section>
  );
}
