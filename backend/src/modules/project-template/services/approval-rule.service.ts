import { AppError } from "@/shared/errors/app-error";
import * as repo from "@/modules/project-template/project-template.repository";
import type {
  CreateApprovalRuleInput,
  UpdateApprovalRuleInput,
} from "@/modules/project-template/project-template.schema";
import {
  ensureDraftTemplate,
  touchTemplate,
} from "@/modules/project-template/services/template.service";

async function ensureTransitionInTemplate(
  templateId: number,
  workflowId: number,
  transitionId: number,
) {
  const workflow = await repo.findWorkflow(templateId, workflowId);
  if (!workflow) {
    throw new AppError(404, "Không tìm thấy workflow");
  }

  const transition = await repo.findTransition(workflowId, transitionId);
  if (!transition) {
    throw new AppError(404, "Không tìm thấy transition");
  }

  return transition;
}

async function assertRejectStatus(
  workflowId: number,
  toStatusId: number,
  onRejectStatusId: number,
) {
  if (onRejectStatusId === toStatusId) {
    throw new AppError(
      400,
      "Trạng thái từ chối không được trùng trạng thái đích",
    );
  }
  const status = await repo.findStatus(workflowId, onRejectStatusId);
  if (!status) {
    throw new AppError(400, "Trạng thái từ chối không thuộc workflow này");
  }
}

export async function createApprovalRule(
  templateId: number,
  workflowId: number,
  transitionId: number,
  userId: number,
  input: CreateApprovalRuleInput,
) {
  await ensureDraftTemplate(templateId);

  const transition = await ensureTransitionInTemplate(
    templateId,
    workflowId,
    transitionId,
  );

  if ((await repo.countApprovalRules(transitionId)) > 0) {
    throw new AppError(409, "Bước chuyển này đã yêu cầu duyệt");
  }

  await assertRejectStatus(
    workflowId,
    transition.toStatusId,
    input.onRejectStatusId,
  );

  const rule = await repo.createApprovalRule({
    transition: { connect: { id: transitionId } },
    onRejectStatus: { connect: { id: input.onRejectStatusId } },
  });

  await touchTemplate(templateId, userId);
  return rule;
}

export async function updateApprovalRule(
  templateId: number,
  workflowId: number,
  transitionId: number,
  ruleId: number,
  userId: number,
  input: UpdateApprovalRuleInput,
) {
  await ensureDraftTemplate(templateId);

  const transition = await ensureTransitionInTemplate(
    templateId,
    workflowId,
    transitionId,
  );

  const rule = await repo.findApprovalRule(transitionId, ruleId);
  if (!rule) {
    throw new AppError(404, "Không tìm thấy quy tắc duyệt");
  }

  await assertRejectStatus(
    workflowId,
    transition.toStatusId,
    input.onRejectStatusId,
  );

  const updated = await repo.updateApprovalRule(ruleId, {
    onRejectStatus: { connect: { id: input.onRejectStatusId } },
  });

  await touchTemplate(templateId, userId);
  return updated;
}

export async function deleteApprovalRule(
  templateId: number,
  workflowId: number,
  transitionId: number,
  ruleId: number,
  userId: number,
) {
  await ensureDraftTemplate(templateId);
  await ensureTransitionInTemplate(templateId, workflowId, transitionId);

  const rule = await repo.findApprovalRule(transitionId, ruleId);
  if (!rule) {
    throw new AppError(404, "Không tìm thấy quy tắc duyệt");
  }

  await repo.deleteApprovalRule(ruleId);
  await touchTemplate(templateId, userId);
}
