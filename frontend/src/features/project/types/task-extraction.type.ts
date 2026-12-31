import type { ProjectPriority } from "@/features/project/types/project.type";

export type TaskExtractionStatus =
  | "PENDING"
  | "PROCESSING"
  | "READY"
  | "FAILED"
  | "SUBMITTED"
  | "DISCARDED";

export type DraftWarning =
  | "ASSIGNEE_UNKNOWN"
  | "ASSIGNEE_AMBIGUOUS"
  | "REVIEWER_CHECK"
  | "TASK_TYPE_UNKNOWN"
  | "EVIDENCE_NOT_FOUND";

export type ExtractionDraft = {
  title: string;
  description: string | null;
  priority: ProjectPriority;
  estimatedMinutes: number | null;
  startDate: string | null;
  dueDate: string | null;
  taskTypeId: number | null;
  proposedAssigneeId: number | null;
  assigneeName: string | null;
  proposedReviewerId: number | null;
  reviewerName: string | null;
  reviewersInSource: string[];
  evidence: string;
  warnings: DraftWarning[];
};

export type TaskExtraction = {
  id: number;
  status: TaskExtractionStatus;
  meetingDate: string;
  sourceText: string;
  drafts: ExtractionDraft[];
  errorMessage: string | null;
  createdAt: string;
};
