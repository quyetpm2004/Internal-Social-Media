import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import Field from "@/components/shared/Field";
import Input from "@/components/shared/Input";
import Modal from "@/components/shared/Modal";
import Select from "@/components/shared/Select";
import { taskProposalApi } from "@/features/project/api/task-proposal.api";
import type {
  ProjectMemberItem,
  ProjectPriority,
  ProjectWorkflowTaskType,
} from "@/features/project/types/project.type";
import type {
  SaveTaskProposalPayload,
  TaskProposal,
} from "@/features/project/types/task-proposal.type";
import { toastApiError } from "@/features/project-template/utils/api-error";
import { useDescriptionImageUpload } from "@/features/project/hooks/useDescriptionImageUpload";
import { compactDescriptionImages } from "@/features/project/utils/compact-description-images";
import RichTextEditor from "@/features/new-feed/components/RichTextEditor";
import {
  isRichTextEmpty,
  sanitizePostHtml,
} from "@/features/new-feed/utils/rich-text";
import DateInput from "@/components/shared/DateInput";

const PRIORITIES: ProjectPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const FORM_ID = "task-proposal-form";

type ProposalFormModalProps = {
  projectId: number;
  members: ProjectMemberItem[];
  taskTypes: ProjectWorkflowTaskType[];
  proposal: TaskProposal | null;
  onClose: () => void;
  onSaved: () => void;
};

type Draft = {
  title: string;
  description: string;
  priority: ProjectPriority;
  estimatedMinutes: string;
  startDate: string;
  dueDate: string;
  taskTypeId: string;
  proposedAssigneeId: string;
  proposedReviewerId: string;
};

type Errors = Partial<
  Record<"title" | "dates" | "estimate" | "reviewer", string>
>;

function initialDraft(proposal: TaskProposal | null): Draft {
  return {
    title: proposal?.title ?? "",
    description: proposal?.description ?? "",
    priority: proposal?.priority ?? "MEDIUM",
    estimatedMinutes:
      proposal?.estimatedMinutes != null
        ? String(proposal.estimatedMinutes)
        : "",
    startDate: proposal?.startDate ?? "",
    dueDate: proposal?.dueDate ?? "",
    taskTypeId: proposal?.taskType ? String(proposal.taskType.id) : "",
    proposedAssigneeId: proposal?.proposedAssignee
      ? String(proposal.proposedAssignee.id)
      : "",
    proposedReviewerId: proposal?.proposedReviewer
      ? String(proposal.proposedReviewer.id)
      : "",
  };
}

export default function ProposalFormModal({
  projectId,
  members,
  taskTypes,
  proposal,
  onClose,
  onSaved,
}: ProposalFormModalProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(proposal));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [descriptionUploading, setDescriptionUploading] = useState(false);
  const uploadDescriptionImage = useDescriptionImageUpload();

  const patch = (partial: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...partial }));

  const validate = (): SaveTaskProposalPayload | null => {
    const next: Errors = {};
    const title = draft.title.trim();
    if (!title) next.title = t("taskProposal.titleRequired");
    if (draft.startDate && draft.dueDate && draft.dueDate < draft.startDate) {
      next.dates = t("taskProposal.dateOrder");
    }
    if (
      draft.proposedReviewerId &&
      draft.proposedReviewerId === draft.proposedAssigneeId
    ) {
      next.reviewer = t("taskProposal.reviewerIsAssignee");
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
      title,
      description: isRichTextEmpty(draft.description)
        ? null
        : compactDescriptionImages(sanitizePostHtml(draft.description)),
      priority: draft.priority,
      estimatedMinutes: estimate,
      startDate: draft.startDate || null,
      dueDate: draft.dueDate || null,
      taskTypeId: draft.taskTypeId ? Number(draft.taskTypeId) : null,
      phaseId: proposal?.phase?.id ?? null,
      proposedAssigneeId: draft.proposedAssigneeId
        ? Number(draft.proposedAssigneeId)
        : null,
      proposedReviewerId: draft.proposedReviewerId
        ? Number(draft.proposedReviewerId)
        : null,
    };
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || descriptionUploading) return;
    const payload = validate();
    if (!payload) return;
    setSaving(true);
    try {
      if (proposal) {
        await taskProposalApi.update(projectId, proposal.id, payload);
        toast.success(t("taskProposal.updated"));
      } else {
        await taskProposalApi.create(projectId, payload);
        toast.success(t("taskProposal.created"));
      }
      onSaved();
      onClose();
    } catch (error) {
      toastApiError(error);
    } finally {
      setSaving(false);
    }
  };

  const activeTaskTypes = taskTypes.filter((taskType) => taskType.isActive);

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={
        proposal ? t("taskProposal.editTitle") : t("taskProposal.createTitle")
      }
      size="xl"
      className="max-h-[94vh] sm:max-w-3xl"
      formId={FORM_ID}
      loading={saving || descriptionUploading}
      confirmText={
        proposal ? t("taskProposal.save") : t("taskProposal.submit")
      }
    >
      <form id={FORM_ID} className="space-y-4" onSubmit={handleSubmit}>
        <Field
          label={t("taskProposal.title")}
          htmlFor="proposal-title"
          required
          error={errors.title}
        >
          <Input
            id="proposal-title"
            value={draft.title}
            maxLength={200}
            placeholder={t("taskProposal.titlePlaceholder")}
            aria-invalid={Boolean(errors.title)}
            onChange={(event) => patch({ title: event.target.value })}
          />
        </Field>

        <Field label={t("taskProposal.description")}>
          <RichTextEditor
            value={draft.description}
            onChange={(html) => patch({ description: html })}
            allowMentionAll={false}
            placeholder={t("taskProposal.description")}
            minRows={4}
            extended
            uploadImage={uploadDescriptionImage}
            onUploadingChange={setDescriptionUploading}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("taskProposal.priority")} htmlFor="proposal-priority">
            <Select
              id="proposal-priority"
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
            htmlFor="proposal-estimate"
            error={errors.estimate}
          >
            <Input
              id="proposal-estimate"
              type="number"
              min={0}
              value={draft.estimatedMinutes}
              aria-invalid={Boolean(errors.estimate)}
              onChange={(event) =>
                patch({ estimatedMinutes: event.target.value })
              }
            />
          </Field>
          <Field label={t("taskProposal.startDate")} htmlFor="proposal-start">
            <DateInput
              id="proposal-start"
              value={draft.startDate}
              onChange={(nextDate) => patch({ startDate: nextDate })}
            />
          </Field>
          <Field
            label={t("taskProposal.dueDate")}
            htmlFor="proposal-due"
            error={errors.dates}
          >
            <DateInput
              id="proposal-due"
              value={draft.dueDate}
              aria-invalid={Boolean(errors.dates)}
              onChange={(nextDate) => patch({ dueDate: nextDate })}
            />
          </Field>
          <Field label={t("taskProposal.taskType")} htmlFor="proposal-type">
            <Select
              id="proposal-type"
              value={draft.taskTypeId}
              onChange={(event) => patch({ taskTypeId: event.target.value })}
            >
              <option value="">{t("taskProposal.noTaskType")}</option>
              {activeTaskTypes.map((taskType) => (
                <option key={taskType.id} value={taskType.id}>
                  {taskType.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t("taskProposal.proposedAssignee")}
            htmlFor="proposal-assignee"
          >
            <Select
              id="proposal-assignee"
              value={draft.proposedAssigneeId}
              onChange={(event) =>
                patch({ proposedAssigneeId: event.target.value })
              }
            >
              <option value="">{t("taskProposal.noAssignee")}</option>
              {members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.fullName}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={t("taskProposal.proposedReviewer")}
            htmlFor="proposal-reviewer"
            error={errors.reviewer}
          >
            <Select
              id="proposal-reviewer"
              value={draft.proposedReviewerId}
              aria-invalid={Boolean(errors.reviewer)}
              onChange={(event) =>
                patch({ proposedReviewerId: event.target.value })
              }
            >
              <option value="">{t("taskProposal.noReviewer")}</option>
              {members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.fullName}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </form>
    </Modal>
  );
}
