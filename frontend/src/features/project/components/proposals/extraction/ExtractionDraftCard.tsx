import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Checkbox from "@/components/shared/Checkbox";
import DateInput from "@/components/shared/DateInput";
import Field from "@/components/shared/Field";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import RichTextEditor from "@/features/new-feed/components/RichTextEditor";
import { useDescriptionImageUpload } from "@/features/project/hooks/useDescriptionImageUpload";
import type {
  ProjectMemberItem,
  ProjectPriority,
  ProjectWorkflowTaskType,
} from "@/features/project/types/project.type";
import type {
  DraftErrors,
  EditableDraft,
} from "@/features/project/utils/extraction-draft";
import { cn } from "@/lib/utils";

const PRIORITIES: ProjectPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

type ExtractionDraftCardProps = {
  draft: EditableDraft;
  errors: DraftErrors;
  members: ProjectMemberItem[];
  taskTypes: ProjectWorkflowTaskType[];
  onChange: (partial: Partial<EditableDraft>) => void;
  onUploadingChange: (uploading: boolean) => void;
};

export default function ExtractionDraftCard({
  draft,
  errors,
  members,
  taskTypes,
  onChange,
  onUploadingChange,
}: ExtractionDraftCardProps) {
  const { t } = useTranslation();
  const uploadDescriptionImage = useDescriptionImageUpload();
  const id = (name: string) => `${draft.key}-${name}`;
  const isMissing = (userId: string) =>
    userId !== "" && !members.some((item) => String(item.userId) === userId);

  return (
    <li
      className={cn(
        "space-y-3 rounded-2xl border bg-white p-4",
        draft.selected ? "border-primary/40" : "border-slate-200 opacity-60",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="pt-3">
          <Checkbox
            aria-label={t("taskExtraction.select")}
            checked={draft.selected}
            onChange={(event) => onChange({ selected: event.target.checked })}
          />
        </div>
        <div className="min-w-0 flex-1">
          <Field
            label={t("taskProposal.title")}
            htmlFor={id("title")}
            required
            error={errors.title && t(errors.title)}
          >
            <Input
              id={id("title")}
              value={draft.title}
              maxLength={200}
              aria-invalid={Boolean(errors.title)}
              onChange={(event) => onChange({ title: event.target.value })}
            />
          </Field>
        </div>
      </div>

      {draft.evidence && (
        <blockquote className="border-l-2 border-slate-300 pl-3 text-xs text-slate-500">
          {draft.evidence}
        </blockquote>
      )}
      {draft.warnings.map((warning) => (
        <p
          key={warning}
          className="flex items-center gap-1.5 text-xs text-amber-700"
        >
          <AlertTriangle className="size-3.5 shrink-0" />
          {t(`taskExtraction.warning.${warning}`, {
            name: draft.assigneeName,
            reviewers: draft.reviewersInSource.join(", "),
          })}
        </p>
      ))}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field
          label={t("taskProposal.proposedAssignee")}
          htmlFor={id("assignee")}
        >
          <Select
            id={id("assignee")}
            value={draft.proposedAssigneeId}
            onChange={(event) =>
              onChange({ proposedAssigneeId: event.target.value })
            }
          >
            <option value="">{t("taskProposal.noAssignee")}</option>
            {isMissing(draft.proposedAssigneeId) && (
              <option value={draft.proposedAssigneeId}>
                {draft.assigneeName}
              </option>
            )}
            {members.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.fullName}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={t("taskProposal.proposedReviewer")}
          htmlFor={id("reviewer")}
          error={errors.reviewer && t(errors.reviewer)}
        >
          <Select
            id={id("reviewer")}
            value={draft.proposedReviewerId}
            aria-invalid={Boolean(errors.reviewer)}
            onChange={(event) =>
              onChange({ proposedReviewerId: event.target.value })
            }
          >
            <option value="">{t("taskProposal.noReviewer")}</option>
            {isMissing(draft.proposedReviewerId) && (
              <option value={draft.proposedReviewerId}>
                {draft.reviewerName}
              </option>
            )}
            {members.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.fullName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("taskProposal.taskType")} htmlFor={id("type")}>
          <Select
            id={id("type")}
            value={draft.taskTypeId}
            onChange={(event) => onChange({ taskTypeId: event.target.value })}
          >
            <option value="">{t("taskProposal.noTaskType")}</option>
            {taskTypes
              .filter((item) => item.isActive)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={t("taskProposal.priority")} htmlFor={id("priority")}>
          <Select
            id={id("priority")}
            value={draft.priority}
            onChange={(event) =>
              onChange({ priority: event.target.value as ProjectPriority })
            }
          >
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {t(`pages.projects.tasks.priority.${priority}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("taskProposal.startDate")} htmlFor={id("start")}>
          <DateInput
            id={id("start")}
            value={draft.startDate}
            onChange={(startDate) => onChange({ startDate })}
          />
        </Field>
        <Field
          label={t("taskProposal.dueDate")}
          htmlFor={id("due")}
          error={errors.dates && t(errors.dates)}
        >
          <DateInput
            id={id("due")}
            value={draft.dueDate}
            aria-invalid={Boolean(errors.dates)}
            onChange={(dueDate) => onChange({ dueDate })}
          />
        </Field>
        <Field
          label={t("pages.projects.tasks.form.estimate")}
          htmlFor={id("estimate")}
          error={errors.estimate && t(errors.estimate)}
        >
          <Input
            id={id("estimate")}
            type="number"
            min={0}
            value={draft.estimatedMinutes}
            aria-invalid={Boolean(errors.estimate)}
            onChange={(event) =>
              onChange({ estimatedMinutes: event.target.value })
            }
          />
        </Field>
      </div>

      <Field label={t("taskProposal.description")}>
        <RichTextEditor
          value={draft.description}
          onChange={(description) => onChange({ description })}
          allowMentionAll={false}
          placeholder={t("taskProposal.description")}
          minRows={4}
          extended
          uploadImage={uploadDescriptionImage}
          onUploadingChange={onUploadingChange}
        />
      </Field>
    </li>
  );
}
