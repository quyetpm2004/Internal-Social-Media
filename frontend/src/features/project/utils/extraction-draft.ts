import type { ProjectPriority } from "@/features/project/types/project.type";
import type {
  DraftWarning,
  ExtractionDraft,
} from "@/features/project/types/task-extraction.type";
import type { SaveTaskProposalPayload } from "@/features/project/types/task-proposal.type";
import { compactDescriptionImages } from "@/features/project/utils/compact-description-images";
import {
  isRichTextEmpty,
  sanitizePostHtml,
} from "@/features/new-feed/utils/rich-text";

export type EditableDraft = {
  key: string;
  selected: boolean;
  title: string;
  description: string;
  priority: ProjectPriority;
  estimatedMinutes: string;
  startDate: string;
  dueDate: string;
  taskTypeId: string;
  proposedAssigneeId: string;
  assigneeName: string | null;
  proposedReviewerId: string;
  reviewerName: string | null;
  reviewersInSource: string[];
  evidence: string;
  warnings: DraftWarning[];
};

export type DraftErrors = {
  title?: string;
  dates?: string;
  estimate?: string;
  reviewer?: string;
};

export function toEditableDraft(
  draft: ExtractionDraft,
  index: number,
): EditableDraft {
  return {
    key: `ai-${index}`,
    selected: !draft.warnings.includes("EVIDENCE_NOT_FOUND"),
    title: draft.title,
    description: textToHtml(draft.description ?? ""),
    priority: draft.priority,
    estimatedMinutes: draft.estimatedMinutes?.toString() ?? "",
    startDate: draft.startDate ?? "",
    dueDate: draft.dueDate ?? "",
    taskTypeId: draft.taskTypeId?.toString() ?? "",
    proposedAssigneeId: draft.proposedAssigneeId?.toString() ?? "",
    assigneeName: draft.assigneeName,
    proposedReviewerId: draft.proposedReviewerId?.toString() ?? "",
    reviewerName: draft.reviewerName,
    reviewersInSource: draft.reviewersInSource,
    evidence: draft.evidence,
    warnings: draft.warnings,
  };
}

export function emptyDraft(): EditableDraft {
  return {
    key: `new-${Date.now()}`,
    selected: true,
    title: "",
    description: "",
    priority: "MEDIUM",
    estimatedMinutes: "",
    startDate: "",
    dueDate: "",
    taskTypeId: "",
    proposedAssigneeId: "",
    assigneeName: null,
    proposedReviewerId: "",
    reviewerName: null,
    reviewersInSource: [],
    evidence: "",
    warnings: [],
  };
}

export function validateDraft(draft: EditableDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = "taskProposal.titleRequired";
  if (draft.startDate && draft.dueDate && draft.dueDate < draft.startDate) {
    errors.dates = "taskProposal.dateOrder";
  }
  if (
    draft.proposedReviewerId &&
    draft.proposedReviewerId === draft.proposedAssigneeId
  ) {
    errors.reviewer = "taskProposal.reviewerIsAssignee";
  }
  if (draft.estimatedMinutes.trim()) {
    const minutes = Number(draft.estimatedMinutes);
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1_000_000) {
      errors.estimate = "pages.projects.tasks.form.estimateInvalid";
    }
  }
  return errors;
}

function textToHtml(text: string) {
  const escaped = text
    .trim()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  if (!escaped) return "";
  return escaped
    .split(/\n+/)
    .map((line) => `<p>${line}</p>`)
    .join("");
}

export function toProposalPayload(
  draft: EditableDraft,
): SaveTaskProposalPayload {
  return {
    title: draft.title.trim(),
    description: isRichTextEmpty(draft.description)
      ? null
      : compactDescriptionImages(sanitizePostHtml(draft.description)),
    priority: draft.priority,
    estimatedMinutes: draft.estimatedMinutes.trim()
      ? Number(draft.estimatedMinutes)
      : null,
    startDate: draft.startDate || null,
    dueDate: draft.dueDate || null,
    taskTypeId: draft.taskTypeId ? Number(draft.taskTypeId) : null,
    phaseId: null,
    proposedAssigneeId: draft.proposedAssigneeId
      ? Number(draft.proposedAssigneeId)
      : null,
    proposedReviewerId: draft.proposedReviewerId
      ? Number(draft.proposedReviewerId)
      : null,
  };
}
