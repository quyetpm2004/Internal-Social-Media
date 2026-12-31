import type { ProjectPriority } from "@/features/project/types/project.type";
import type { NewDependencyPayload } from "@/features/project/types/dependency.type";

export type TaskProposalStatus = "PENDING" | "APPROVED" | "REJECTED";

export type TaskProposalPerson = {
  id: number;
  fullName: string;
  avatarUrl: string | null;
};

export type TaskProposal = {
  id: number;
  title: string;
  description: string | null;
  priority: ProjectPriority;
  estimatedMinutes: number | null;
  startDate: string | null;
  dueDate: string | null;
  taskType: { id: number; name: string } | null;
  phase: { id: number; name: string } | null;
  proposer: TaskProposalPerson | null;
  proposedAssignee: TaskProposalPerson | null;
  proposedReviewer: TaskProposalPerson | null;
  status: TaskProposalStatus;
  reviewedBy: { id: number; fullName: string } | null;
  reviewedAt: string | null;
  rejectReason: string | null;
  taskId: number | null;
  createdAt: string;
  canEdit: boolean;
  canReview: boolean;
};

export type SaveTaskProposalPayload = {
  title: string;
  description: string | null;
  priority: ProjectPriority;
  estimatedMinutes: number | null;
  startDate: string | null;
  dueDate: string | null;
  taskTypeId: number | null;
  phaseId: number | null;
  proposedAssigneeId: number | null;
  proposedReviewerId: number | null;
};

export type ApproveTaskProposalPayload = {
  title: string;
  workflowId: number;
  taskTypeId: number;
  statusId?: number | null;
  priority: ProjectPriority;
  startDate: string | null;
  dueDate: string | null;
  estimatedMinutes: number | null;
  assignees: Array<{ projectRoleId: number; userId: number }>;
  reviewerId: number | null;
  phaseId?: number | null;
  dependencies?: NewDependencyPayload[];
};
