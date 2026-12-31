export interface ExtractionInput {
  meetingDate: string;
  members: Array<{ name: string; role: string }>;
  taskTypes: string[];
  text: string;
}

export interface ExtractionResult {
  tasks: unknown[];
  incomplete: boolean;
}

export interface TaskExtractor {
  extract(
    input: ExtractionInput,
    signal: AbortSignal,
  ): Promise<ExtractionResult>;
}

export type DraftWarning =
  | "ASSIGNEE_UNKNOWN"
  | "ASSIGNEE_AMBIGUOUS"
  | "REVIEWER_CHECK"
  | "TASK_TYPE_UNKNOWN"
  | "EVIDENCE_NOT_FOUND";

export interface ExtractionDraft {
  title: string;
  description: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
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
}

export class ExtractionError extends Error {}

export class ChunkError extends ExtractionError {}
