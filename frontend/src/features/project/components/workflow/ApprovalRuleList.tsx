import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import Modal from "@/components/shared/Modal";
import Select from "@/components/shared/Select";
import { projectApi } from "@/features/project/api/project.api";
import ApprovalRuleFormModal from "@/features/project/components/workflow/ApprovalRuleFormModal";
import { statusLabel } from "@/features/project/components/workflow/workflow-flow";
import type {
  ProjectWorkflow,
  ProjectWorkflowApprovalRule,
  ProjectWorkflowTransition,
  SaveProjectApprovalRulePayload,
} from "@/features/project/types/project.type";
import { toastApiError } from "@/features/project-template/utils/api-error";

type ApprovalRuleListProps = {
  projectId: number;
  workflow: ProjectWorkflow;
  canConfigure: boolean;
  onChanged: () => Promise<void>;
};

export default function ApprovalRuleList({
  projectId,
  workflow,
  canConfigure,
  onChanged,
}: ApprovalRuleListProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<{
    transition: ProjectWorkflowTransition;
    rule: ProjectWorkflowApprovalRule;
  } | null>(null);
  const [removing, setRemoving] = useState<{
    transition: ProjectWorkflowTransition;
    rule: ProjectWorkflowApprovalRule;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async (value: SaveProjectApprovalRulePayload) => {
    if (!editing) return;
    setBusy(true);
    try {
      await projectApi.updateApprovalRule(
        projectId,
        workflow.id,
        editing.transition.id,
        editing.rule.id,
        value,
      );
      toast.success(t("pages.projects.workflowPanel.ruleUpdated"));
      setEditing(null);
      await onChanged();
    } catch (error) {
      toastApiError(error);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await projectApi.deleteApprovalRule(
        projectId,
        workflow.id,
        removing.transition.id,
        removing.rule.id,
      );
      toast.success(t("pages.projects.workflowPanel.ruleDeleted"));
      setRemoving(null);
      await onChanged();
    } catch (error) {
      toastApiError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900">
        {t("pages.projects.workflowPanel.rules")}
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        {t("pages.projects.workflowPanel.reviewerHint")}
      </p>
      {workflow.transitions.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          {t("pages.projects.workflowPanel.noTransitions")}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {workflow.transitions.map((transition) => (
            <RuleGroup
              key={transition.id}
              projectId={projectId}
              workflow={workflow}
              transition={transition}
              canConfigure={canConfigure}
              busy={busy}
              setBusy={setBusy}
              onChanged={onChanged}
              onEdit={(rule) => setEditing({ transition, rule })}
              onDelete={(rule) => setRemoving({ transition, rule })}
            />
          ))}
        </div>
      )}

      <ApprovalRuleFormModal
        open={editing != null}
        rule={editing?.rule ?? null}
        statuses={workflow.statuses}
        toStatusId={editing?.transition.toStatusId ?? -1}
        submitting={busy}
        onClose={() => {
          if (!busy) setEditing(null);
        }}
        onSubmit={handleSave}
      />

      <Modal
        open={removing != null}
        onClose={() => {
          if (!busy) setRemoving(null);
        }}
        title={t("pages.projects.workflowPanel.deleteRule")}
        description={t("pages.projects.workflowPanel.deleteRulePlain")}
        variant="danger"
        confirmText={t("common.delete")}
        loading={busy}
        onConfirm={handleDelete}
      />
    </section>
  );
}

function RuleGroup({
  projectId,
  workflow,
  transition,
  canConfigure,
  busy,
  setBusy,
  onChanged,
  onEdit,
  onDelete,
}: {
  projectId: number;
  workflow: ProjectWorkflow;
  transition: ProjectWorkflowTransition;
  canConfigure: boolean;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onChanged: () => Promise<void>;
  onEdit: (rule: ProjectWorkflowApprovalRule) => void;
  onDelete: (rule: ProjectWorkflowApprovalRule) => void;
}) {
  const { t } = useTranslation();
  const [rejectStatusId, setRejectStatusId] = useState("");

  const rule = transition.approvalRules[0] ?? null;
  const rejectOptions = workflow.statuses.filter(
    (status) => status.id !== transition.toStatusId,
  );

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    if (!rejectStatusId) return;
    setBusy(true);
    try {
      await projectApi.createApprovalRule(
        projectId,
        workflow.id,
        transition.id,
        { onRejectStatusId: Number(rejectStatusId) },
      );
      toast.success(t("pages.projects.workflowPanel.ruleCreated"));
      setRejectStatusId("");
      await onChanged();
    } catch (error) {
      toastApiError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
      <p className="text-sm font-semibold text-slate-800">{transition.name}</p>
      <p className="text-xs text-slate-500">
        {statusLabel(workflow.statuses, transition.fromStatusId)} →{" "}
        {statusLabel(workflow.statuses, transition.toStatusId)}
      </p>
      {rule ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
          <span>
            {t("pages.projects.workflowPanel.reviewerApproves")} ·{" "}
            {t("pages.projects.workflowPanel.rejectShort", {
              status: statusLabel(workflow.statuses, rule.onRejectStatusId),
            })}
          </span>
          {canConfigure && (
            <span>
              <button
                type="button"
                disabled={busy}
                onClick={() => onEdit(rule)}
                className="cursor-pointer px-2 text-xs font-semibold text-primary hover:underline disabled:opacity-50"
              >
                {t("pages.projects.workflowPanel.edit")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onDelete(rule)}
                className="cursor-pointer px-2 text-xs font-semibold text-rose-600 hover:underline disabled:opacity-50"
              >
                {t("common.delete")}
              </button>
            </span>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-500">
          {t("pages.projects.workflowPanel.noRules")}
        </p>
      )}

      {canConfigure && !rule && (
        <form
          onSubmit={handleAdd}
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <div className="w-44">
            <Select
              aria-label={t("pages.projects.workflowPanel.rejectStatus")}
              value={rejectStatusId}
              onChange={(event) => setRejectStatusId(event.target.value)}
              required
            >
              <option value="">
                {t("pages.projects.workflowPanel.rejectStatus")}
              </option>
              {rejectOptions.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.name}
                </option>
              ))}
            </Select>
          </div>
          <button
            type="submit"
            disabled={busy || rejectOptions.length === 0}
            className="h-10 cursor-pointer rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
          >
            {t("pages.projects.workflowPanel.requireApproval")}
          </button>
        </form>
      )}
    </div>
  );
}
