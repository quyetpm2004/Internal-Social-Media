import type { TaskProposalRow } from "@/modules/project/task-proposal.repository";

function formatDateOnly(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : null;
}

function mapPerson(
  person: TaskProposalRow["proposer"] | null,
  avatarUrls: Map<string, string>,
) {
  if (!person) return null;
  const key = person.profile?.avatarKey;
  return {
    id: person.id,
    fullName: person.fullName,
    avatarUrl: key ? (avatarUrls.get(key) ?? null) : null,
  };
}

export function proposalAvatarKeys(rows: TaskProposalRow[]) {
  return rows.flatMap((row) => [
    row.proposer.profile?.avatarKey,
    row.proposedAssignee?.profile?.avatarKey,
    row.proposedReviewer?.profile?.avatarKey,
  ]);
}

export function mapTaskProposal(
  row: TaskProposalRow,
  avatarUrls: Map<string, string>,
  access: { canEdit: boolean; canReview: boolean },
) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    priority: row.priority,
    estimatedMinutes: row.estimatedMinutes,
    startDate: formatDateOnly(row.startDate),
    dueDate: formatDateOnly(row.dueDate),
    taskType: row.taskType,
    phase: row.phase,
    proposer: mapPerson(row.proposer, avatarUrls),
    proposedAssignee: mapPerson(row.proposedAssignee, avatarUrls),
    proposedReviewer: mapPerson(row.proposedReviewer, avatarUrls),
    status: row.status,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    rejectReason: row.rejectReason,
    taskId: row.taskId,
    createdAt: row.createdAt.toISOString(),
    canEdit: access.canEdit,
    canReview: access.canReview,
  };
}

export type TaskProposalView = ReturnType<typeof mapTaskProposal>;
