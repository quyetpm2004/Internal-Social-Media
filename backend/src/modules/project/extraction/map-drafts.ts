import type { DraftWarning, ExtractionDraft } from "./extraction.types";
import type { ModelTask } from "./model-output";

interface MapContext {
  sourceText: string;
  members: Array<{ userId: number; fullName: string }>;
  taskTypes: Array<{ id: number; key: string }>;
}

export function normalizeText(value: string) {
  return value.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

function resolveAssignee(name: string | null, members: MapContext["members"]) {
  if (!name?.trim()) return { userId: null, fullName: null, warning: null };
  const matches = members.filter(
    (member) => normalizeText(member.fullName) === normalizeText(name),
  );
  if (matches.length === 1) {
    return {
      userId: matches[0].userId,
      fullName: matches[0].fullName,
      warning: null,
    };
  }
  const warning: DraftWarning =
    matches.length === 0 ? "ASSIGNEE_UNKNOWN" : "ASSIGNEE_AMBIGUOUS";
  return { userId: null, fullName: name.trim(), warning };
}

function resolveReviewer(
  names: string[],
  assigneeId: number | null,
  members: MapContext["members"],
) {
  const matched = names
    .map((name) => resolveAssignee(name, members))
    .find((item) => item.userId !== null && item.userId !== assigneeId);
  return {
    userId: matched?.userId ?? null,
    fullName: matched?.fullName ?? null,
    needsCheck: names.length > 1 || (names.length === 1 && !matched),
  };
}

export function mapDrafts(
  tasks: ModelTask[],
  context: MapContext,
): ExtractionDraft[] {
  const source = normalizeText(context.sourceText);
  const seen = new Set<string>();
  const drafts: ExtractionDraft[] = [];

  for (const task of tasks) {
    const key = JSON.stringify([
      normalizeText(task.title),
      normalizeText(task.assignee ?? ""),
    ]);
    if (seen.has(key)) continue;
    seen.add(key);

    const warnings: DraftWarning[] = [];
    const assignee = resolveAssignee(task.assignee, context.members);
    if (assignee.warning) warnings.push(assignee.warning);

    const reviewerNames = task.reviewers
      .map((name) => name.trim())
      .filter(Boolean);
    const reviewer = resolveReviewer(
      reviewerNames,
      assignee.userId,
      context.members,
    );
    if (reviewer.needsCheck) warnings.push("REVIEWER_CHECK");

    const taskType = context.taskTypes.find(
      (item) => item.key === task.task_type,
    );
    if (task.task_type && !taskType) warnings.push("TASK_TYPE_UNKNOWN");

    const evidence = normalizeText(task.evidence);
    if (!evidence || !source.includes(evidence)) {
      warnings.push("EVIDENCE_NOT_FOUND");
    }

    drafts.push({
      title: task.title.slice(0, 200),
      description: task.description?.trim().slice(0, 1000) || null,
      priority: task.priority,
      estimatedMinutes: task.estimated_minutes,
      startDate: task.start_date,
      dueDate: task.due_date,
      taskTypeId: taskType?.id ?? null,
      proposedAssigneeId: assignee.userId,
      assigneeName: assignee.fullName,
      proposedReviewerId: reviewer.userId,
      reviewerName: reviewer.fullName,
      reviewersInSource: reviewerNames,
      evidence: task.evidence,
      warnings,
    });
  }
  return drafts.slice(0, 50);
}
