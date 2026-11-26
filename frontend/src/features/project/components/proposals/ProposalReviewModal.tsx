import { useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import Field from "@/components/shared/Field";
import Input from "@/components/shared/Input";
import Modal from "@/components/shared/Modal";
import Select from "@/components/shared/Select";
import { Textarea } from "@/components/ui/textarea";
import RichTextContent from "@/features/new-feed/components/RichTextContent";
import { taskProposalApi } from "@/features/project/api/task-proposal.api";
import type {
  ProjectMemberItem,
  ProjectPriority,
  ProjectWorkflow,
  ProjectWorkflowRole,
  ProjectWorkflowTaskType,
} from "@/features/project/types/project.type";
import type {
  ApproveTaskProposalPayload,
  TaskProposal,
} from "@/features/project/types/task-proposal.type";
import { taskTypeMatchesWorkflow } from "@/features/project/utils/task-type-workflow";
import { toastApiError } from "@/features/project-template/utils/api-error";
import { workloadApi } from "@/features/workload/api/workload.api";
import WorkloadBar from "@/features/workload/components/WorkloadBar";
import type { ProjectMemberWorkload } from "@/features/workload/types/workload.type";
import { startOfWeekIso } from "@/features/workload/utils/workload-level";

const PRIORITIES: ProjectPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

type ProposalReviewModalProps = {
  projectId: number;
  proposal: TaskProposal;
  workflows: ProjectWorkflow[];
  taskTypes: ProjectWorkflowTaskType[];
  roles: ProjectWorkflowRole[];
  members: ProjectMemberItem[];
  onClose: () => void;
  onDone: () => void;
};

type AssigneeDraft = { projectRoleId: number; userId: string };

type Draft = {
  workflowId: string;
  taskTypeId: string;
  priority: ProjectPriority;
  startDate: string;
  dueDate: string;
  estimatedMinutes: string;
  assignees: AssigneeDraft[];
  reviewerIds: number[];
};

type Errors = Partial<
  Record<"workflowId" | "taskTypeId" | "assignees" | "dates" | "estimate", string>
>;

function initialDraft(
  proposal: TaskProposal,
  workflows: ProjectWorkflow[],
  taskTypes: ProjectWorkflowTaskType[],
  members: ProjectMemberItem[],
  roles: ProjectWorkflowRole[],
): Draft {
  const activeWorkflows = workflows.filter((workflow) => workflow.isActive);
  const matchingType = proposal.taskType
    ? taskTypes.find((taskType) => taskType.id === proposal.taskType?.id)
    : undefined;
  const workflow =
    activeWorkflows.find((item) =>
      matchingType ? taskTypeMatchesWorkflow(matchingType, item) : false,
    ) ??
    activeWorkflows.find((item) => item.isDefault) ??
    activeWorkflows[0];

  const proposed = proposal.proposedAssignee
    ? members.find((member) => member.userId === proposal.proposedAssignee?.id)
    : undefined;
  const roleId =
    proposed?.roles.find((role) => roles.some((item) => item.id === role.id))
      ?.id ?? roles[0]?.id;

  return {
    workflowId: workflow ? String(workflow.id) : "",
    taskTypeId:
      matchingType && workflow && taskTypeMatchesWorkflow(matchingType, workflow)
        ? String(matchingType.id)
        : "",
    priority: proposal.priority,
    startDate: proposal.startDate ?? "",
    dueDate: proposal.dueDate ?? "",
    estimatedMinutes:
      proposal.estimatedMinutes != null ? String(proposal.estimatedMinutes) : "",
    assignees:
      proposed && roleId
        ? [{ projectRoleId: roleId, userId: String(proposed.userId) }]
        : [],
    reviewerIds: [],
  };
}

export default function ProposalReviewModal({
  projectId,
  proposal,
  workflows,
  taskTypes,
  roles,
  members,
  onClose,
  onDone,
}: ProposalReviewModalProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Draft>(() =>
    initialDraft(proposal, workflows, taskTypes, members, roles),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [workload, setWorkload] = useState<ProjectMemberWorkload[] | null>(null);

  const weekStart = useMemo(
    () =>
      startOfWeekIso(
        draft.startDate ? new Date(`${draft.startDate}T00:00:00`) : new Date(),
      ),
    [draft.startDate],
  );

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await workloadApi.getProjectWorkload(
          projectId,
          weekStart,
        );
        if (!cancelled) setWorkload(response.data.items);
      } catch (error) {
        if (!cancelled) {
          setWorkload([]);
          toastApiError(error);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [projectId, weekStart]);

  const workloadByUser = useMemo(
    () => new Map((workload ?? []).map((item) => [item.userId, item])),
    [workload],
  );

  const activeWorkflows = workflows.filter((workflow) => workflow.isActive);
  const selectedWorkflow =
    activeWorkflows.find((workflow) => String(workflow.id) === draft.workflowId) ??
    null;
  const availableTypes = taskTypes.filter(
    (taskType) =>
      taskType.isActive && taskTypeMatchesWorkflow(taskType, selectedWorkflow),
  );
  const availableRoles = [...roles]
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .filter(
      (role) =>
        !draft.assignees.some((row) => row.projectRoleId === role.id),
    );

  const patch = (partial: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...partial }));

  const roleName = (roleId: number) =>
    roles.find((role) => role.id === roleId)?.name ?? String(roleId);

  const peopleInRole = (roleId: number) =>
    members.filter((member) => member.roles.some((role) => role.id === roleId));

  const personLabel = (member: ProjectMemberItem) => {
    const item = workloadByUser.get(member.userId);
    const mark =
      member.userId === proposal.proposedAssignee?.id
        ? ` · ${t("taskProposal.proposedMark")}`
        : "";
    return item
      ? `${member.fullName} — ${item.percent}%${mark}`
      : `${member.fullName}${mark}`;
  };

  const sortedWorkload = useMemo(
    () => [...(workload ?? [])].sort((a, b) => a.percent - b.percent),
    [workload],
  );

  const overloaded = draft.assignees.filter((row) => {
    const level = workloadByUser.get(Number(row.userId))?.level;
    return level === "WARNING" || level === "OVERLOADED";
  });

  const validate = (): ApproveTaskProposalPayload | null => {
    const next: Errors = {};
    if (!draft.workflowId) {
      next.workflowId = t("taskProposal.workflowRequired");
    }
    if (!draft.taskTypeId) {
      next.taskTypeId = t("taskProposal.taskTypeRequired");
    }
    if (draft.assignees.length === 0) {
      next.assignees = t("taskProposal.assigneeRequired");
    } else if (draft.assignees.some((row) => !row.userId)) {
      next.assignees = t("pages.projects.tasks.form.assigneePersonRequired");
    }
    if (draft.startDate && draft.dueDate && draft.dueDate < draft.startDate) {
      next.dates = t("taskProposal.dateOrder");
    }
    let estimate: number | null = null;
    if (draft.estimatedMinutes.trim() !== "") {
      const parsed = Number(draft.estimatedMinutes);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1_000_000) {
        next.estimate = t("pages.projects.tasks.form.estimateInvalid");
      } else {
        estimate = parsed;
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return null;

    return {
      title: proposal.title,
      workflowId: Number(draft.workflowId),
      taskTypeId: Number(draft.taskTypeId),
      priority: draft.priority,
      startDate: draft.startDate || null,
      dueDate: draft.dueDate || null,
      estimatedMinutes: estimate,
      assignees: draft.assignees.map((row) => ({
        projectRoleId: row.projectRoleId,
        userId: Number(row.userId),
      })),
      reviewerIds: draft.reviewerIds,
      phaseId: proposal.phase?.id ?? null,
    };
  };

  const handleFailure = (error: unknown) => {
    if (isAxiosError(error) && error.response?.status === 409) {
      toast.error(t("taskProposal.alreadyHandled"));
      onDone();
      onClose();
      return;
    }
    toastApiError(error);
  };

  const handleApprove = async () => {
    if (busy) return;
    const payload = validate();
    if (!payload) return;
    setBusy(true);
    try {
      await taskProposalApi.approve(projectId, proposal.id, payload);
      toast.success(t("taskProposal.approved"));
      onDone();
      onClose();
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (busy) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError(t("taskProposal.rejectReasonRequired"));
      return;
    }
    setBusy(true);
    try {
      await taskProposalApi.reject(projectId, proposal.id, trimmed);
      toast.success(t("taskProposal.rejected"));
      onDone();
      onClose();
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={t("taskProposal.reviewTitle")}
      size="xl"
      className="max-h-[94vh] sm:max-w-6xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setRejecting((value) => !value)}
            className="h-10 cursor-pointer rounded-lg border border-rose-200 px-4 text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
          >
            {t("taskProposal.reject")}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="h-10 cursor-pointer rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {t("taskProposal.cancel")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleApprove}
              className="h-10 cursor-pointer rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
            >
              {busy ? t("common.processing") : t("taskProposal.approve")}
            </button>
          </div>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-base font-semibold text-slate-900">
              {proposal.title}
            </p>
            {proposal.description && (
              <div className="mt-2 text-sm text-slate-600">
                <RichTextContent content={proposal.description} />
              </div>
            )}
            <p className="mt-3 text-xs text-slate-500">
              {t("taskProposal.proposer")}: {proposal.proposer?.fullName ?? "—"}
              {proposal.proposedAssignee
                ? ` · ${t("taskProposal.proposedAssignee")}: ${proposal.proposedAssignee.fullName}`
                : ""}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label={t("taskProposal.workflow")}
              htmlFor="review-workflow"
              error={errors.workflowId}
            >
              <Select
                id="review-workflow"
                value={draft.workflowId}
                onChange={(event) =>
                  patch({ workflowId: event.target.value, taskTypeId: "" })
                }
              >
                <option value="">
                  {t("pages.projects.tasks.form.pickWorkflow")}
                </option>
                {activeWorkflows.map((workflow) => (
                  <option key={workflow.id} value={workflow.id}>
                    {workflow.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={t("taskProposal.taskType")}
              htmlFor="review-type"
              error={errors.taskTypeId}
            >
              <Select
                id="review-type"
                value={draft.taskTypeId}
                onChange={(event) => patch({ taskTypeId: event.target.value })}
              >
                <option value="">
                  {t("pages.projects.tasks.form.pickTaskType")}
                </option>
                {availableTypes.map((taskType) => (
                  <option key={taskType.id} value={taskType.id}>
                    {taskType.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("taskProposal.priority")} htmlFor="review-priority">
              <Select
                id="review-priority"
                value={draft.priority}
                onChange={(event) =>
                  patch({ priority: event.target.value as ProjectPriority })
                }
              >
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {t(`pages.projects.tasks.priority.${priority}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={t("pages.projects.tasks.form.estimate")}
              htmlFor="review-estimate"
              error={errors.estimate}
            >
              <Input
                id="review-estimate"
                type="number"
                min={0}
                value={draft.estimatedMinutes}
                onChange={(event) =>
                  patch({ estimatedMinutes: event.target.value })
                }
              />
            </Field>
            <Field label={t("taskProposal.startDate")} htmlFor="review-start">
              <Input
                id="review-start"
                type="date"
                value={draft.startDate}
                onChange={(event) => patch({ startDate: event.target.value })}
              />
            </Field>
            <Field
              label={t("taskProposal.dueDate")}
              htmlFor="review-due"
              error={errors.dates}
            >
              <Input
                id="review-due"
                type="date"
                value={draft.dueDate}
                onChange={(event) => patch({ dueDate: event.target.value })}
              />
            </Field>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">
              {t("taskProposal.assignees")}
              <span className="ml-0.5 text-red-500">*</span>
            </p>
            {draft.assignees.map((row) => (
              <div
                key={row.projectRoleId}
                className="grid grid-cols-[8rem_minmax(0,1fr)_auto] items-end gap-2"
              >
                <span className="pb-2.5 text-xs font-semibold text-slate-500">
                  {roleName(row.projectRoleId)}
                </span>
                <Select
                  value={row.userId}
                  onChange={(event) =>
                    patch({
                      assignees: draft.assignees.map((item) =>
                        item.projectRoleId === row.projectRoleId
                          ? { ...item, userId: event.target.value }
                          : item,
                      ),
                    })
                  }
                >
                  <option value="">
                    {t("pages.projects.tasks.form.pickPerson")}
                  </option>
                  {peopleInRole(row.projectRoleId).map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {personLabel(member)}
                    </option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      assignees: draft.assignees.filter(
                        (item) => item.projectRoleId !== row.projectRoleId,
                      ),
                    })
                  }
                  className="mb-1.5 cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100"
                  aria-label={roleName(row.projectRoleId)}
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
            <Select
              value=""
              disabled={availableRoles.length === 0}
              onChange={(event) => {
                const roleId = Number(event.target.value);
                if (!roleId) return;
                patch({
                  assignees: [
                    ...draft.assignees,
                    { projectRoleId: roleId, userId: "" },
                  ],
                });
              }}
            >
              <option value="">{t("taskProposal.addAssignee")}</option>
              {availableRoles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </Select>
            {errors.assignees && (
              <p className="text-xs text-red-600">{errors.assignees}</p>
            )}
            {overloaded.length > 0 && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
                {t("taskProposal.overloadWarning")}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">
              {t("taskProposal.reviewers")}
            </p>
            {draft.reviewerIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {draft.reviewerIds.map((userId) => (
                  <span
                    key={userId}
                    className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700"
                  >
                    {members.find((member) => member.userId === userId)
                      ?.fullName ?? userId}
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          reviewerIds: draft.reviewerIds.filter(
                            (id) => id !== userId,
                          ),
                        })
                      }
                      className="cursor-pointer rounded-full p-0.5 hover:bg-sky-100"
                      aria-label={String(userId)}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <Select
              value=""
              onChange={(event) => {
                const userId = Number(event.target.value);
                if (!userId || draft.reviewerIds.includes(userId)) return;
                patch({ reviewerIds: [...draft.reviewerIds, userId] });
              }}
            >
              <option value="">{t("pages.projects.tasks.form.addReviewer")}</option>
              {members
                .filter((member) => !draft.reviewerIds.includes(member.userId))
                .map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.fullName}
                  </option>
                ))}
            </Select>
          </div>

          {rejecting && (
            <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
              <Field
                label={t("taskProposal.rejectReason")}
                htmlFor="review-reason"
                error={reasonError}
              >
                <Textarea
                  id="review-reason"
                  value={reason}
                  maxLength={1000}
                  rows={3}
                  className="rounded-lg border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                  placeholder={t("taskProposal.rejectReasonPlaceholder")}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setReasonError("");
                  }}
                />
              </Field>
              <button
                type="button"
                disabled={busy}
                onClick={handleReject}
                className="h-10 cursor-pointer rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {t("taskProposal.confirmReject")}
              </button>
            </div>
          )}
        </div>

        <aside className="space-y-3">
          <p className="text-sm font-medium text-slate-700">
            {t("taskProposal.workloadWeek")}
          </p>
          {workload === null ? (
            <p className="text-sm text-slate-500">
              {t("taskProposal.loadingWorkload")}
            </p>
          ) : (
            <ul className="space-y-3">
              {sortedWorkload.map((item) => (
                <li key={item.userId} className="space-y-1">
                  <p className="text-sm text-slate-800">
                    {item.fullName}
                    {item.userId === proposal.proposedAssignee?.id && (
                      <span className="ml-2 rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                        {t("taskProposal.proposedMark")}
                      </span>
                    )}
                  </p>
                  <WorkloadBar
                    percent={item.percent}
                    level={item.level}
                    uncountableCount={item.uncountableCount}
                    showLevel
                  />
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </Modal>
  );
}
