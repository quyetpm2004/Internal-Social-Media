import { Prisma, ProjectPriority, TaskProposalStatus } from "@prisma/client";
import {
  assertDates,
  avatarUrlMap,
  presentDescription,
  storedDescription,
  toDate,
} from "@/modules/project/task-common";
import {
  assertPeopleShape,
  createTaskWithin,
  getProjectTask,
} from "@/modules/project/services/project-task.service";
import * as projectRepository from "@/modules/project/project.repository";
import * as projectTaskRepository from "@/modules/project/project-task.repository";
import * as proposalRepository from "@/modules/project/task-proposal.repository";
import {
  mapTaskProposal,
  proposalAvatarKeys,
} from "@/modules/project/task-proposal.mapper";
import type {
  ApproveTaskProposalInput,
  RejectTaskProposalInput,
  SaveTaskProposalInput,
  TaskProposalListQuery,
} from "@/modules/project/task-proposal.schema";
import { AUDIT_ACTIONS, recordEvent } from "@/shared/audit";
import { AppError } from "@/shared/errors/app-error";
import prisma from "@/shared/utils/prisma";

const FORBIDDEN = "Bạn không có quyền thực hiện thao tác này";
const NOT_FOUND = "Không tìm thấy đề xuất";
const ALREADY_HANDLED = "Đề xuất đã được xử lý";

export async function assertMember(projectId: number, userId: number) {
  await projectRepository.findVisibleProject(projectId, userId);
  const member = await projectTaskRepository.isProjectMember(projectId, userId);
  if (!member) throw new AppError(403, FORBIDDEN);
}

async function assertProposalInput(
  projectId: number,
  input: SaveTaskProposalInput,
) {
  assertDates(input.startDate, input.dueDate);

  if (input.proposedAssigneeId != null) {
    const member = await projectTaskRepository.isProjectMember(
      projectId,
      input.proposedAssigneeId,
    );
    if (!member) {
      throw new AppError(400, "Người được chọn không thuộc dự án");
    }
  }
  if (input.proposedReviewerId != null) {
    if (input.proposedReviewerId === input.proposedAssigneeId) {
      throw new AppError(400, "Người duyệt không được là người phụ trách");
    }
    const member = await projectTaskRepository.isProjectMember(
      projectId,
      input.proposedReviewerId,
    );
    if (!member) {
      throw new AppError(400, "Người duyệt không thuộc dự án");
    }
  }
  if (input.taskTypeId != null) {
    const taskType = await projectTaskRepository.findTaskTypeInProject(
      projectId,
      input.taskTypeId,
    );
    if (!taskType) throw new AppError(400, "Loại công việc không hợp lệ");
  }
  if (input.phaseId != null) {
    const phase = await proposalRepository.findPhaseInProject(
      projectId,
      input.phaseId,
    );
    if (!phase) throw new AppError(400, "Giai đoạn không hợp lệ");
  }
}

function proposalData(input: SaveTaskProposalInput, description: string | null) {
  return {
    title: input.title,
    description,
    priority: input.priority as ProjectPriority,
    estimatedMinutes: input.estimatedMinutes,
    startDate: toDate(input.startDate),
    dueDate: toDate(input.dueDate),
    taskTypeId: input.taskTypeId ?? null,
    phaseId: input.phaseId ?? null,
    proposedAssigneeId: input.proposedAssigneeId ?? null,
    proposedReviewerId: input.proposedReviewerId ?? null,
  };
}

async function presentProposals(
  rows: proposalRepository.TaskProposalRow[],
  userId: number,
  isManager: boolean,
) {
  const avatarUrls = await avatarUrlMap(proposalAvatarKeys(rows));
  const descriptions = await Promise.all(
    rows.map((row) => presentDescription(row.description)),
  );
  return rows.map((row, index) =>
    mapTaskProposal({ ...row, description: descriptions[index] }, avatarUrls, {
      canEdit:
        row.proposerId === userId && row.status === TaskProposalStatus.PENDING,
      canReview: isManager && row.status === TaskProposalStatus.PENDING,
    }),
  );
}

export async function loadOwnPendingProposal(
  projectId: number,
  proposalId: number,
  userId: number,
) {
  const proposal = await proposalRepository.findTaskProposal(
    projectId,
    proposalId,
  );
  if (!proposal) throw new AppError(404, NOT_FOUND);
  if (proposal.proposerId !== userId) throw new AppError(403, FORBIDDEN);
  if (proposal.status !== TaskProposalStatus.PENDING) {
    throw new AppError(400, ALREADY_HANDLED);
  }
  return proposal;
}

export async function prepareProposal(
  projectId: number,
  userId: number,
  input: SaveTaskProposalInput,
) {
  await assertProposalInput(projectId, input);
  const description = await storedDescription(
    prisma,
    userId,
    null,
    input.description,
  );
  return proposalData(input, description.html);
}

export async function createProposalWithin(
  tx: Prisma.TransactionClient,
  projectId: number,
  userId: number,
  data: ReturnType<typeof proposalData>,
) {
  const row = await proposalRepository.createTaskProposal(tx, {
    projectId,
    proposerId: userId,
    ...data,
  });
  await recordEvent(tx, {
    action: AUDIT_ACTIONS.TASK_PROPOSAL_CREATED,
    actorId: userId,
    entityType: "task_proposal",
    entityId: row.id,
    projectId,
    data: {
      title: row.title,
      proposedAssigneeId: row.proposedAssignee?.id ?? null,
    },
  });
  return row;
}

export async function createTaskProposal(
  projectId: number,
  userId: number,
  input: SaveTaskProposalInput,
) {
  await assertMember(projectId, userId);
  const data = await prepareProposal(projectId, userId, input);
  const created = await prisma.$transaction((tx) =>
    createProposalWithin(tx, projectId, userId, data),
  );

  const [view] = await presentProposals([created], userId, false);
  return view;
}

export async function listTaskProposals(
  projectId: number,
  userId: number,
  query: TaskProposalListQuery,
) {
  await assertMember(projectId, userId);
  const isManager = await projectRepository.canManageMembers(projectId, userId);
  const rows = await proposalRepository.listTaskProposals(
    projectId,
    isManager ? null : userId,
    query.status,
  );
  return presentProposals(rows, userId, isManager);
}

export async function getTaskProposal(
  projectId: number,
  proposalId: number,
  userId: number,
) {
  await assertMember(projectId, userId);
  const isManager = await projectRepository.canManageMembers(projectId, userId);
  const row = await proposalRepository.findTaskProposal(projectId, proposalId);
  if (!row || (!isManager && row.proposerId !== userId)) {
    throw new AppError(404, NOT_FOUND);
  }
  const [view] = await presentProposals([row], userId, isManager);
  return view;
}

export async function updateTaskProposal(
  projectId: number,
  proposalId: number,
  userId: number,
  input: SaveTaskProposalInput,
) {
  await assertMember(projectId, userId);
  await loadOwnPendingProposal(projectId, proposalId, userId);
  await assertProposalInput(projectId, input);
  const description = await storedDescription(
    prisma,
    userId,
    null,
    input.description,
  );

  const count = await proposalRepository.updatePendingTaskProposal(
    proposalId,
    proposalData(input, description.html),
  );
  if (count === 0) throw new AppError(409, ALREADY_HANDLED);
  const updated = await proposalRepository.findTaskProposal(
    projectId,
    proposalId,
  );
  if (!updated) throw new AppError(404, NOT_FOUND);
  const [view] = await presentProposals([updated], userId, false);
  return view;
}

export async function withdrawTaskProposal(
  projectId: number,
  proposalId: number,
  userId: number,
) {
  await assertMember(projectId, userId);
  await loadOwnPendingProposal(projectId, proposalId, userId);
  const count = await proposalRepository.deletePendingTaskProposal(proposalId);
  if (count === 0) throw new AppError(409, ALREADY_HANDLED);
}

async function assertManagerAndLoadPending(
  projectId: number,
  proposalId: number,
  userId: number,
) {
  await assertMember(projectId, userId);
  const isManager = await projectRepository.canManageMembers(projectId, userId);
  if (!isManager) throw new AppError(403, FORBIDDEN);
  const proposal = await proposalRepository.findTaskProposal(
    projectId,
    proposalId,
  );
  if (!proposal) throw new AppError(404, NOT_FOUND);
  if (proposal.status !== TaskProposalStatus.PENDING) {
    throw new AppError(409, ALREADY_HANDLED);
  }
  return proposal;
}

export async function approveTaskProposal(
  projectId: number,
  proposalId: number,
  reviewerId: number,
  input: ApproveTaskProposalInput,
) {
  const proposal = await assertManagerAndLoadPending(
    projectId,
    proposalId,
    reviewerId,
  );
  const proposerIsMember = await projectTaskRepository.isProjectMember(
    projectId,
    proposal.proposerId,
  );
  if (!proposerIsMember) {
    throw new AppError(400, "Người đề xuất không còn thuộc dự án");
  }
  assertDates(input.startDate, input.dueDate);
  assertPeopleShape({
    ...input,
    description: null,
    reporterId: proposal.proposerId,
  });

  const taskId = await prisma.$transaction(
    async (tx) => {
      const claimed = await proposalRepository.resolvePendingProposal(
        tx,
        proposalId,
        {
          status: TaskProposalStatus.APPROVED,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
        },
      );
      if (claimed === 0) throw new AppError(409, ALREADY_HANDLED);

      const current = await proposalRepository.findTaskProposalInTx(
        tx,
        projectId,
        proposalId,
      );
      if (!current) throw new AppError(404, NOT_FOUND);
      const createdTaskId = await createTaskWithin(
        tx,
        projectId,
        current.proposerId,
        {
          ...input,
          description: current.description,
          reporterId: current.proposerId,
          attachmentIds: [],
        },
      );
      await proposalRepository.setTaskProposalTask(
        tx,
        proposalId,
        createdTaskId,
      );
      const assigneeIds = input.assignees.map((assignee) => assignee.userId);
      const proposedAssigneeId = current.proposedAssignee?.id ?? null;
      await recordEvent(tx, {
        action: AUDIT_ACTIONS.TASK_PROPOSAL_APPROVED,
        actorId: reviewerId,
        entityType: "task_proposal",
        entityId: proposalId,
        projectId,
        data: {
          taskId: createdTaskId,
          proposedAssigneeId,
          assigneeIds,
          changedAssignee:
            proposedAssigneeId === null ||
            assigneeIds.length !== 1 ||
            assigneeIds[0] !== proposedAssigneeId,
        },
      });
      return createdTaskId;
    },
    { timeout: 15000 },
  );

  return getProjectTask(projectId, taskId, reviewerId);
}

export async function rejectTaskProposal(
  projectId: number,
  proposalId: number,
  reviewerId: number,
  input: RejectTaskProposalInput,
) {
  await assertManagerAndLoadPending(projectId, proposalId, reviewerId);

  await prisma.$transaction(async (tx) => {
    const claimed = await proposalRepository.resolvePendingProposal(
      tx,
      proposalId,
      {
        status: TaskProposalStatus.REJECTED,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        rejectReason: input.reason,
      },
    );
    if (claimed === 0) throw new AppError(409, ALREADY_HANDLED);
    await recordEvent(tx, {
      action: AUDIT_ACTIONS.TASK_PROPOSAL_REJECTED,
      actorId: reviewerId,
      entityType: "task_proposal",
      entityId: proposalId,
      projectId,
      data: { reason: input.reason },
    });
  });
}
