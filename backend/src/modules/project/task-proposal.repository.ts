import prisma from "@/shared/utils/prisma";
import { Prisma, TaskProposalStatus } from "@prisma/client";

const personSelect = {
  id: true,
  fullName: true,
  profile: { select: { avatarKey: true } },
} satisfies Prisma.UserSelect;

export const taskProposalSelect = {
  id: true,
  projectId: true,
  proposerId: true,
  title: true,
  description: true,
  priority: true,
  estimatedMinutes: true,
  startDate: true,
  dueDate: true,
  status: true,
  reviewedAt: true,
  rejectReason: true,
  taskId: true,
  createdAt: true,
  proposer: { select: personSelect },
  proposedAssignee: { select: personSelect },
  proposedReviewer: { select: personSelect },
  reviewedBy: { select: { id: true, fullName: true } },
  taskType: { select: { id: true, name: true } },
  phase: { select: { id: true, name: true } },
} satisfies Prisma.TaskProposalSelect;

export type TaskProposalRow = Prisma.TaskProposalGetPayload<{
  select: typeof taskProposalSelect;
}>;

export function createTaskProposal(
  tx: Prisma.TransactionClient,
  data: Prisma.TaskProposalUncheckedCreateInput,
) {
  return tx.taskProposal.create({ data, select: taskProposalSelect });
}

export function findTaskProposal(projectId: number, proposalId: number) {
  return prisma.taskProposal.findFirst({
    where: { id: proposalId, projectId },
    select: taskProposalSelect,
  });
}

export function findTaskProposalInTx(
  tx: Prisma.TransactionClient,
  projectId: number,
  proposalId: number,
) {
  return tx.taskProposal.findFirst({
    where: { id: proposalId, projectId },
    select: taskProposalSelect,
  });
}

export function listTaskProposals(
  projectId: number,
  proposerId: number | null,
  status: TaskProposalStatus | undefined,
) {
  return prisma.taskProposal.findMany({
    where: {
      projectId,
      ...(proposerId !== null ? { proposerId } : {}),
      ...(status ? { status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: taskProposalSelect,
  });
}

export async function updatePendingTaskProposal(
  proposalId: number,
  data: Prisma.TaskProposalUncheckedUpdateManyInput,
) {
  const result = await prisma.taskProposal.updateMany({
    where: { id: proposalId, status: TaskProposalStatus.PENDING },
    data,
  });
  return result.count;
}

export async function deletePendingTaskProposal(proposalId: number) {
  const result = await prisma.taskProposal.deleteMany({
    where: { id: proposalId, status: TaskProposalStatus.PENDING },
  });
  return result.count;
}

export async function resolvePendingProposal(
  tx: Prisma.TransactionClient,
  proposalId: number,
  data: Prisma.TaskProposalUncheckedUpdateManyInput,
) {
  const result = await tx.taskProposal.updateMany({
    where: { id: proposalId, status: TaskProposalStatus.PENDING },
    data,
  });
  return result.count;
}

export function findPhaseInProject(projectId: number, phaseId: number) {
  return prisma.projectPhase.findFirst({
    where: { id: phaseId, projectId },
    select: { id: true },
  });
}

export function setTaskProposalTask(
  tx: Prisma.TransactionClient,
  proposalId: number,
  taskId: number,
) {
  return tx.taskProposal.update({
    where: { id: proposalId },
    data: { taskId },
    select: { id: true },
  });
}
