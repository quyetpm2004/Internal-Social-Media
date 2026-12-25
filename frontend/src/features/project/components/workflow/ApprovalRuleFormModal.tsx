import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Field from "@/components/shared/Field";
import Modal from "@/components/shared/Modal";
import Select from "@/components/shared/Select";
import type {
  ProjectWorkflowApprovalRule,
  ProjectWorkflowStatusDetail,
  SaveProjectApprovalRulePayload,
} from "@/features/project/types/project.type";

type ApprovalRuleFormModalProps = {
  open: boolean;
  rule: ProjectWorkflowApprovalRule | null;
  statuses: ProjectWorkflowStatusDetail[];
  toStatusId: number;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (value: SaveProjectApprovalRulePayload) => void;
};

export default function ApprovalRuleFormModal({
  open,
  rule,
  statuses,
  toStatusId,
  submitting,
  onClose,
  onSubmit,
}: ApprovalRuleFormModalProps) {
  const { t } = useTranslation();
  const [rejectStatusId, setRejectStatusId] = useState("");
  const [error, setError] = useState("");

  const rejectOptions = statuses.filter((status) => status.id !== toStatusId);

  const [syncedOpen, setSyncedOpen] = useState(false);
  const [syncedRule, setSyncedRule] = useState(rule);

  if (open !== syncedOpen || rule !== syncedRule) {
    setSyncedOpen(open);
    setSyncedRule(rule);
    if (open && rule) {
      setRejectStatusId(String(rule.onRejectStatusId));
      setError("");
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!rejectStatusId) {
      setError(t("pages.projects.workflowPanel.rejectRequired"));
      return;
    }
    onSubmit({ onRejectStatusId: Number(rejectStatusId) });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("pages.projects.workflowPanel.editRule")}
      formId="project-approval-rule-form"
      confirmText={t("common.save")}
      loading={submitting}
      confirmDisabled={!rule}
      size="lg"
    >
      {rule && (
        <form
          id="project-approval-rule-form"
          className="space-y-4"
          onSubmit={handleSubmit}
        >
          <Field label={t("pages.projects.workflowPanel.rejectStatus")}>
            <Select
              value={rejectStatusId}
              onChange={(event) => setRejectStatusId(event.target.value)}
              required
            >
              <option value="">
                {t("pages.projects.workflowPanel.chooseStatus")}
              </option>
              {rejectOptions.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.name}
                </option>
              ))}
            </Select>
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      )}
    </Modal>
  );
}
