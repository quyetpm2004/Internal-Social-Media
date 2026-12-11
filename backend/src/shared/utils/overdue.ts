import { Prisma, WorkflowStatusCategory } from "@prisma/client";

export const OPEN_CATEGORIES: WorkflowStatusCategory[] = [
  WorkflowStatusCategory.TODO,
  WorkflowStatusCategory.IN_PROGRESS,
];

export function isOpenCategory(category: WorkflowStatusCategory) {
  return OPEN_CATEGORIES.includes(category);
}

export function isOverdue(
  task: { dueIso: string | null; category: WorkflowStatusCategory },
  todayIso: string,
) {
  return (
    task.dueIso !== null &&
    task.dueIso < todayIso &&
    isOpenCategory(task.category)
  );
}

export function overdueWhere(today: Date): Prisma.TaskWhereInput {
  return {
    dueDate: { lt: today },
    status: { category: { in: OPEN_CATEGORIES } },
  };
}
