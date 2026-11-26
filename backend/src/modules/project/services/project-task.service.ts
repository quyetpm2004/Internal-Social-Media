import {
  ApprovalApproverType,
  Prisma,
  ProjectPriority,
  TemplateTaskRole,
  WorkflowStatusCategory,
  WorkflowTransitionMode,
} from "@prisma/client";
import {
  mapProjectTaskDetail,
  mapProjectTaskListItem,
} from "@/modules/project/project.mapper";
import {
  assertDates,
  attachmentFailure,
  avatarUrlMap,
  mapStoredFile,
  mapTaskComment,
  isCalendarDate,
  presentDescription,
  resolveCompletedAt,
  storedDescription,
  toDate,
} from "@/modules/project/task-common";
import * as projectRepository from "@/modules/project/project.repository";
import * as projectTaskRepository from "@/modules/project/project-task.repository";
import type { TaskMemberWrite } from "@/modules/project/project-task.repository";
import { createInitialDependencies } from "@/modules/project/services/project-dependency.service";
import type {
  CreateProjectTaskCommentInput,
  CreateProjectTaskInput,
  ProjectTaskListQuery,
  RejectProjectTaskInput,
  SaveProjectTaskInput,
  UpdateProjectTaskStatusInput,
} from "@/modules/project/project.schema";
import {
  diffIds,
  diffTaskFields,
  loadStatusSnapshot,
  loadTaskStatusSnapshot,
  AUDIT_ACTIONS,
  recordTaskAssigned,
  recordTaskCreated,
  recordTaskDeleted,
  recordTaskStatusChanged,
  recordTaskUpdated,
  snapshotOf,
} from "@/shared/audit";
import { AppError } from "@/shared/errors/app-error";
import prisma from "@/shared/utils/prisma";
import { buildTaskHistory } from "@/modules/project/services/task-history.service";

function taskTypeBelongsToWorkflow(
  taskTypeWorkflowId: number | null,
  workflow: { id: number; isDefault: boolean },
) {
  if (taskTypeWorkflowId === workflow.id) return true;
  return taskTypeWorkflowId == null && workflow.isDefault;
}

export function assertPeopleShape(input: SaveProjectTaskInput) {
  if (input.assignees.length < 1) {
    throw new AppError(400, "Chọn ít nhất một quyền phụ trách");
  }
  const roleIds = input.assignees.map((assignee) => assignee.projectRoleId);
  if (new Set(roleIds).size !== roleIds.length) {
    throw new AppError(400, "Mỗi quyền phụ trách chỉ chọn một lần");
  }
  if (new Set(input.reviewerIds).size !== input.reviewerIds.length) {
    throw new AppError(400, "Người giám sát bị trùng");
  }
}

function memberRows(
  taskId: number,
  input: SaveProjectTaskInput,
): TaskMemberWrite[] {
  return [
    ...input.assignees.map((assignee) => ({
      taskId,
      userId: assignee.userId,
      taskRole: TemplateTaskRole.ASSIGNEE,
      projectRoleId: assignee.projectRoleId,
    })),
    {
      taskId,
      userId: input.reporterId,
      taskRole: TemplateTaskRole.REPORTER,
      projectRoleId: null,
    },
    ...input.reviewerIds.map((userId) => ({
      taskId,
      userId,
      taskRole: TemplateTaskRole.REVIEWER,
      projectRoleId: null,
    })),
  ];
}

// Check xem user được xem proj hay k
async function assertCanView(projectId: number, userId: number) {
  await projectRepository.findVisibleProject(projectId, userId);
}

async function assertMember(projectId: number, userId: number) {
  const member = await projectTaskRepository.isProjectMember(projectId, userId);
  if (!member) {
    throw new AppError(403, "Bạn không có quyền thực hiện thao tác này");
  }
}

async function assertProjectManager(projectId: number, userId: number) {
  const isManager = await projectRepository.canManageMembers(projectId, userId);
  if (!isManager) {
    throw new AppError(
      403,
      "Thành viên cần gửi đề xuất để quản lý dự án duyệt",
    );
  }
}

/**
 * PM được sửa, xóa và chuyển trạng thái mọi task trong dự án.
 * Người tạo task được sửa và xóa task của mình.
 * Người phụ trách và người giám sát chỉ được chuyển trạng thái.
 * Người không là thành viên (kể cả Giám đốc/Manager chỉ xem) không có quyền nào.
 */
async function taskAccess(
  projectId: number,
  userId: number,
  task: {
    createdById: number;
    members: Array<{ userId: number; taskRole: string }>;
  },
) {
  const [membership, isProjectManager] = await Promise.all([
    projectTaskRepository.isProjectMember(projectId, userId),
    projectRepository.canManageMembers(projectId, userId),
  ]);
  if (!membership) {
    return { canEdit: false, canChangeStatus: false };
  }
  const canEdit = isProjectManager || task.createdById === userId;
  const canChangeStatus =
    canEdit ||
    task.members.some(
      (member) =>
        member.userId === userId &&
        (member.taskRole === TemplateTaskRole.ASSIGNEE ||
          member.taskRole === TemplateTaskRole.REVIEWER),
    );
  return { canEdit, canChangeStatus };
}

/**
 * Tìm trạng thái bắt đầu nếu không có trạng thái được chọn
 */
async function resolveStatusId(
  tx: Prisma.TransactionClient,
  workflowId: number,
  statusId: number | null | undefined,
) {
  if (statusId == null) {
    const initial = await projectTaskRepository.findInitialStatus(
      tx,
      workflowId,
    );
    if (!initial) {
      throw new AppError(400, "Quy trình chưa có trạng thái bắt đầu");
    }
    return initial;
  }

  const status = await projectTaskRepository.findWorkflowStatus(
    tx,
    workflowId,
    statusId,
  );
  if (!status) {
    throw new AppError(400, "Trạng thái không hợp lệ");
  }
  return status;
}

/**
 * Kiểm tra xem quyền phụ trách, người được chọn có hợp lệ hay k
 */
async function assertAssigneesAndUsers(
  tx: Prisma.TransactionClient,
  projectId: number,
  input: SaveProjectTaskInput,
) {
  const roleIds = input.assignees.map((assignee) => assignee.projectRoleId);
  const roles = await projectTaskRepository.findProjectRolesByIds(
    tx,
    projectId,
    roleIds,
  );
  if (roles.length !== roleIds.length) {
    throw new AppError(400, "Quyền phụ trách không hợp lệ");
  }

  const userIds = [
    ...new Set([
      ...input.assignees.map((assignee) => assignee.userId),
      input.reporterId,
      ...input.reviewerIds,
    ]),
  ];
  const members = await projectTaskRepository.findMemberUserIds(
    tx,
    projectId,
    userIds,
  );
  const memberIds = new Set(members.map((member) => member.userId));
  if (userIds.some((userId) => !memberIds.has(userId))) {
    throw new AppError(400, "Người được chọn không thuộc dự án");
  }
}

/**
 * Kiểm tra xem quy trình, loại công việc, trạng thái có hợp lệ hay k
 */
async function resolveTaskWrite(
  tx: Prisma.TransactionClient,
  projectId: number,
  input: SaveProjectTaskInput,
) {
  const workflow = await projectTaskRepository.findActiveWorkflow(
    tx,
    projectId,
    input.workflowId,
  );
  if (!workflow) {
    throw new AppError(400, "Quy trình không hợp lệ");
  }

  const taskType = await projectTaskRepository.findAssignableTaskType(
    tx,
    projectId,
    input.taskTypeId,
  );
  if (!taskType || !taskTypeBelongsToWorkflow(taskType.workflowId, workflow)) {
    throw new AppError(400, "Loại công việc không hợp lệ");
  }

  const status = await resolveStatusId(tx, input.workflowId, input.statusId);
  await assertAssigneesAndUsers(tx, projectId, input);
  if (input.phaseId != null) {
    const phase = await tx.projectPhase.findFirst({
      where: { id: input.phaseId, projectId },
      select: { id: true },
    });
    if (!phase) {
      throw new AppError(400, "Giai đoạn không hợp lệ");
    }
  }

  return { statusId: status.id, statusCategory: status.category };
}

function listFilter(projectId: number, query: ProjectTaskListQuery) {
  return {
    projectId,
    keyword: query.keyword || undefined,
    match: query.match,
    workflowId: query.workflowId,
    taskTypeId: query.taskTypeId,
    statusIds: [
      ...new Set([
        ...(query.statusIds ?? []),
        ...(query.statusId != null ? [query.statusId] : []),
      ]),
    ],
    assigneeId: query.assigneeId,
    reporterId: query.reporterId,
    reviewerId: query.reviewerId,
    date: query.date,
  };
}

/**
 * Check xem date, statusIds, taskType có hợp lệ hay k
 */
async function assertListFilters(
  projectId: number,
  query: ProjectTaskListQuery,
) {
  if (query.date && !isCalendarDate(query.date)) {
    throw new AppError(400, "Ngày không hợp lệ");
  }
  const statusIds = [
    ...new Set([
      ...(query.statusIds ?? []),
      ...(query.statusId != null ? [query.statusId] : []),
    ]),
  ];
  if (statusIds.length > 0 && !query.workflowId) {
    throw new AppError(400, "Chọn quy trình trước khi lọc theo trạng thái");
  }
  let selectedWorkflow: { id: number; isDefault: boolean } | null = null;
  if (query.workflowId) {
    const workflow = await projectTaskRepository.findWorkflowInProject(
      projectId,
      query.workflowId,
    );
    if (!workflow) {
      throw new AppError(400, "Quy trình không hợp lệ");
    }
    selectedWorkflow = workflow;
  }
  if (statusIds.length > 0 && query.workflowId) {
    const statuses = await Promise.all(
      statusIds.map((statusId) =>
        projectTaskRepository.findStatusInWorkflow(query.workflowId!, statusId),
      ),
    );
    if (statuses.some((status) => !status)) {
      throw new AppError(400, "Trạng thái không hợp lệ");
    }
  }
  if (query.taskTypeId) {
    const taskType = await projectTaskRepository.findTaskTypeInProject(
      projectId,
      query.taskTypeId,
    );
    if (!taskType) {
      throw new AppError(400, "Loại công việc không hợp lệ");
    }
    if (
      selectedWorkflow &&
      !taskTypeBelongsToWorkflow(taskType.workflowId, selectedWorkflow)
    ) {
      throw new AppError(400, "Loại công việc không hợp lệ");
    }
  }
}

async function loadDetail(projectId: number, taskId: number, userId: number) {
  const task = await projectTaskRepository.findProjectTaskDetail(
    projectId,
    taskId,
  );
  if (!task) {
    throw new AppError(404, "Không tìm thấy công việc");
  }
  const [access, approval, avatarUrls] = await Promise.all([
    taskAccess(projectId, userId, task),
    approvalView(projectId, userId, task),
    avatarUrlMap(task.members.map((member) => member.user.profile?.avatarKey)),
  ]);
  const detail = mapProjectTaskDetail(task, avatarUrls, {
    ...access,
    ...approval,
  });
  detail.description = await presentDescription(detail.description);
  return detail;
}

export async function getProjectTasks(
  projectId: number,
  userId: number,
  query: ProjectTaskListQuery,
) {
  await assertCanView(projectId, userId);
  await assertListFilters(projectId, query);

  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const filter = listFilter(projectId, query);
  const listWhere = projectTaskRepository.buildTaskWhere(filter, true);
  const summaryWhere = projectTaskRepository.buildTaskWhere(filter, false);

  const [tasks, total, summary, membership] = await Promise.all([
    projectTaskRepository.listProjectTasks(
      listWhere,
      (page - 1) * limit,
      limit,
    ),
    projectTaskRepository.countProjectTasks(listWhere),
    query.workflowId
      ? statusSummary(query.workflowId, summaryWhere)
      : workflowSummary(projectId, summaryWhere),
    projectTaskRepository.isProjectMember(projectId, userId),
  ]);

  const avatarUrls = await avatarUrlMap(
    tasks.flatMap((task) =>
      task.members.map((member) => member.user.profile?.avatarKey),
    ),
  );

  return {
    tasks: tasks.map((task) => ({
      ...mapProjectTaskListItem(task, avatarUrls),
      canEdit: Boolean(membership) && task.createdById === userId,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 0,
    },
    summary,
  };
}

/**
 * Trả về list workflows và số lượng công việc theo workflow
 */
async function workflowSummary(
  projectId: number,
  where: Prisma.TaskWhereInput,
) {
  const [workflows, grouped] = await Promise.all([
    projectTaskRepository.listWorkflowNames(projectId),
    projectTaskRepository.groupTaskCountsByWorkflow(where),
  ]);
  const counts = new Map(
    grouped.map((row) => [row.workflowId, row._count._all]),
  );
  return {
    mode: "workflow" as const,
    workflows: workflows.map((workflow) => ({
      id: workflow.id,
      name: workflow.name,
      count: counts.get(workflow.id) ?? 0,
    })),
  };
}

/**
 Trả về list statuses và số lượng công việc theo status
 */
async function statusSummary(workflowId: number, where: Prisma.TaskWhereInput) {
  const [statuses, grouped] = await Promise.all([
    projectTaskRepository.listStatusSummaries(workflowId),
    projectTaskRepository.groupTaskCountsByStatus(where),
  ]);
  const counts = new Map(grouped.map((row) => [row.statusId, row._count._all]));
  return {
    mode: "status" as const,
    statuses: statuses.map((status) => ({
      id: status.id,
      name: status.name,
      key: status.key,
      color: status.color,
      sortOrder: status.sortOrder,
      count: counts.get(status.id) ?? 0,
    })),
  };
}

function assigneeKeys(
  assignees: Array<{ userId: number; projectRoleId: number }>,
) {
  return assignees
    .map((assignee) => `${assignee.projectRoleId}:${assignee.userId}`)
    .sort()
    .join(",");
}

async function assertAssigneesUnchangedUnlessManager(
  projectId: number,
  userId: number,
  currentMembers: Array<{
    userId: number;
    taskRole: string;
    projectRole: { id: number } | null;
  }>,
  input: SaveProjectTaskInput,
) {
  const currentAssignees = currentMembers
    .filter(
      (member) =>
        member.taskRole === TemplateTaskRole.ASSIGNEE && member.projectRole,
    )
    .map((member) => ({
      userId: member.userId,
      projectRoleId: member.projectRole!.id,
    }));
  if (assigneeKeys(currentAssignees) === assigneeKeys(input.assignees)) {
    return;
  }
  const isManager = await projectRepository.canManageMembers(projectId, userId);
  if (!isManager) {
    throw new AppError(403, "Chỉ quản lý dự án được đổi người phụ trách");
  }
}

export async function createTaskWithin(
  tx: Prisma.TransactionClient,
  projectId: number,
  creatorId: number,
  input: CreateProjectTaskInput,
) {
  const { statusId, statusCategory } = await resolveTaskWrite(
    tx,
    projectId,
    input,
  );
  const completedAt =
    statusCategory === WorkflowStatusCategory.DONE ? new Date() : null;
  const description = await storedDescription(
    tx,
    creatorId,
    null,
    input.description,
  );
  const codes = await projectTaskRepository.allocateTaskCodes(
    tx,
    projectId,
    1,
  );
  const task = await projectTaskRepository.createProjectTask(tx, {
    projectId,
    code: codes[0],
    title: input.title,
    description: description.html,
    workflowId: input.workflowId,
    taskTypeId: input.taskTypeId,
    statusId,
    priority: input.priority as ProjectPriority,
    startDate: toDate(input.startDate),
    dueDate: toDate(input.dueDate),
    estimatedMinutes: input.estimatedMinutes,
    phaseId: input.phaseId ?? null,
    createdById: creatorId,
    completedAt,
  });
  await projectTaskRepository.claimTaskAttachments(
    tx,
    task.id,
    creatorId,
    "DESCRIPTION",
    description.imageIds,
  );
  await projectTaskRepository.claimTaskAttachments(
    tx,
    task.id,
    creatorId,
    "FILE",
    [...new Set(input.attachmentIds ?? [])],
  );
  await projectTaskRepository.createTaskMembers(
    tx,
    memberRows(task.id, input),
  );
  await createInitialDependencies(
    tx,
    projectId,
    task.id,
    input.dependencies,
  );
  // Lưu log
  await recordTaskCreated(
    tx,
    {
      actorId: creatorId,
      taskId: task.id,
      taskCode: codes[0],
      projectId,
      departmentId: null,
    },
    {
      title: input.title,
      status: await loadStatusSnapshot(tx, statusId),
      workflowId: input.workflowId,
      taskTypeId: input.taskTypeId,
      priority: input.priority,
    },
  );

  return task.id;
}

export async function createProjectTask(
  projectId: number,
  userId: number,
  input: CreateProjectTaskInput,
) {
  await assertCanView(projectId, userId);
  await assertProjectManager(projectId, userId);
  assertDates(input.startDate, input.dueDate);
  assertPeopleShape(input);

  let taskId: number;
  try {
    taskId = await prisma.$transaction(
      (tx) => createTaskWithin(tx, projectId, userId, input),
      { timeout: 15000 },
    );
  } catch (error) {
    attachmentFailure(error);
  }

  return loadDetail(projectId, taskId, userId);
}

export async function getProjectTask(
  projectId: number,
  taskId: number,
  userId: number,
) {
  await assertCanView(projectId, userId);
  return loadDetail(projectId, taskId, userId);
}

export async function updateProjectTask(
  projectId: number,
  taskId: number,
  userId: number,
  input: SaveProjectTaskInput,
) {
  await assertCanView(projectId, userId);
  const current = await projectTaskRepository.findProjectTaskDetail(
    projectId,
    taskId,
  );
  if (!current) {
    throw new AppError(404, "Không tìm thấy công việc");
  }
  if (!(await taskAccess(projectId, userId, current)).canEdit) {
    throw new AppError(403, "Bạn không có quyền thực hiện thao tác này");
  }

  assertDates(input.startDate, input.dueDate);
  assertPeopleShape(input);
  await assertAssigneesUnchangedUnlessManager(
    projectId,
    userId,
    current.members,
    input,
  );

  try {
    await prisma.$transaction(
      async (tx) => {
        const { statusId, statusCategory } = await resolveTaskWrite(
          tx,
          projectId,
          input,
        );
        if (input.workflowId === current.workflowId) {
          assertStatusMove(current.workflow, current.statusId, statusId);
        }
        const completedAt = resolveCompletedAt(
          statusCategory,
          current.status.category,
          current.completedAt,
        );
        const description = await storedDescription(
          tx,
          userId,
          taskId,
          input.description,
        );

        const fromStatus = await loadTaskStatusSnapshot(tx, taskId);
        const oldAssigneeIds = current.members
          .filter((member) => member.taskRole === TemplateTaskRole.ASSIGNEE)
          .map((member) => member.userId);

        await projectTaskRepository.updateProjectTask(tx, taskId, {
          title: input.title,
          description: description.html,
          workflowId: input.workflowId,
          taskTypeId: input.taskTypeId,
          statusId,
          priority: input.priority as ProjectPriority,
          startDate: toDate(input.startDate),
          dueDate: toDate(input.dueDate),
          estimatedMinutes: input.estimatedMinutes,
          ...(input.phaseId !== undefined ? { phaseId: input.phaseId } : {}),
          updatedById: userId,
          completedAt,
        });
        await projectTaskRepository.claimTaskAttachments(
          tx,
          taskId,
          userId,
          "DESCRIPTION",
          description.imageIds,
        );
        if (input.attachmentIds) {
          await projectTaskRepository.claimTaskAttachments(
            tx,
            taskId,
            userId,
            "FILE",
            [...new Set(input.attachmentIds)],
          );
        }
        await projectTaskRepository.replaceTaskMembers(
          tx,
          taskId,
          memberRows(taskId, input),
        );

        const base = {
          actorId: userId,
          taskId,
          taskCode: current.code,
          projectId,
          departmentId: null,
        };
        const newAssigneeIds = input.assignees.map(
          (assignee) => assignee.userId,
        );

        const toStatus = await loadStatusSnapshot(tx, statusId);
        if (toStatus.id !== fromStatus.id) {
          await recordTaskStatusChanged(tx, base, {
            from: fromStatus,
            to: toStatus,
            workflowId: input.workflowId,
            assigneeIds: newAssigneeIds,
            reason: "task_update",
          });
        }

        const changes = diffTaskFields(
          {
            title: current.title,
            priority: current.priority,
            startDate: current.startDate,
            dueDate: current.dueDate,
            estimatedMinutes: current.estimatedMinutes,
            taskTypeId: current.taskTypeId,
            workflowId: current.workflowId,
            phaseId: current.phaseId,
          },
          {
            title: input.title,
            priority: input.priority,
            startDate: toDate(input.startDate),
            dueDate: toDate(input.dueDate),
            estimatedMinutes: input.estimatedMinutes,
            taskTypeId: input.taskTypeId,
            workflowId: input.workflowId,
            ...(input.phaseId !== undefined ? { phaseId: input.phaseId } : {}),
          },
        );
        const descriptionChanged = description.html !== current.description;
        if (Object.keys(changes).length > 0 || descriptionChanged) {
          await recordTaskUpdated(tx, base, changes, descriptionChanged);
        }

        const { added, removed } = diffIds(oldAssigneeIds, newAssigneeIds);
        if (added.length > 0 || removed.length > 0) {
          await recordTaskAssigned(tx, base, added, removed);
        }
      },
      { timeout: 15000 },
    );
  } catch (error) {
    attachmentFailure(error);
  }

  return loadDetail(projectId, taskId, userId);
}

type ApprovalRuleLike = {
  approverType: ApprovalApproverType;
  projectRoleId: number | null;
  taskRole: TemplateTaskRole | null;
  onRejectStatusId: number;
};

type ApprovalTask = {
  workflowId: number;
  statusId: number;
  members: Array<{ userId: number; taskRole: string }>;
};

/** Ngữ cảnh để xét tư cách người duyệt của một người trên một task. */
async function approverContext(
  projectId: number,
  userId: number,
  task: ApprovalTask,
) {
  const [member, projectRoleIds] = await Promise.all([
    projectTaskRepository.isProjectMember(projectId, userId),
    projectTaskRepository.findMemberProjectRoleIds(projectId, userId),
  ]);
  return {
    isMember: Boolean(member),
    projectRoleIds,
    taskRoles: task.members
      .filter((m) => m.userId === userId)
      .map((m) => m.taskRole),
  };
}

type ApproverContext = Awaited<ReturnType<typeof approverContext>>;

/** Các quy tắc mà người này thỏa (phải là thành viên dự án). */
function matchingApprovalRules<T extends ApprovalRuleLike>(
  rules: T[],
  ctx: ApproverContext,
): T[] {
  if (!ctx.isMember) return [];
  return rules.filter((rule) =>
    rule.approverType === ApprovalApproverType.PROJECT_ROLE
      ? rule.projectRoleId !== null &&
        ctx.projectRoleIds.includes(rule.projectRoleId)
      : rule.taskRole !== null && ctx.taskRoles.includes(rule.taskRole),
  );
}

/**
 * Bước chuyển có quy tắc duyệt thì chỉ người duyệt hợp lệ mới được duyệt hoặc từ chối:
 * - PROJECT_ROLE: có đúng vai trò dự án được chỉ định.
 * - TASK_ROLE: giữ đúng vai trò trong task (người phụ trách / giám sát / người tạo).
 * Khớp bất kỳ quy tắc nào của bước chuyển là đủ điều kiện.
 * Mỗi quy tắc chỉ cần 1 người duyệt (minApprovals luôn = 1), nên không cần lưu ai đã duyệt.
 * Duyệt = chuyển sang trạng thái đích. Từ chối = về onRejectStatus (rejectProjectTask).
 */
async function assertTransitionApprover(
  projectId: number,
  userId: number,
  task: ApprovalTask,
  toStatusId: number,
) {
  const rules = await projectTaskRepository.findTransitionApprovalRules(
    task.workflowId,
    task.statusId,
    toStatusId,
  );
  if (rules.length === 0) return;

  const ctx = await approverContext(projectId, userId, task);
  if (matchingApprovalRules(rules, ctx).length === 0) {
    throw new AppError(
      403,
      "Bạn không thuộc nhóm được duyệt bước chuyển trạng thái này",
    );
  }
}

async function isTransitionApprover(
  projectId: number,
  userId: number,
  task: ApprovalTask,
  toStatusId: number,
) {
  const rules = await projectTaskRepository.findTransitionApprovalRules(
    task.workflowId,
    task.statusId,
    toStatusId,
  );
  if (rules.length === 0) return false;
  const ctx = await approverContext(projectId, userId, task);
  return matchingApprovalRules(rules, ctx).length > 0;
}

async function approvalView(
  projectId: number,
  userId: number,
  task: ApprovalTask & {
    workflow: {
      transitions: Array<{
        fromStatusId: number;
        toStatusId: number;
        approvalRules: ApprovalRuleLike[];
      }>;
    };
  },
) {
  const guarded = task.workflow.transitions.filter(
    (transition) =>
      transition.fromStatusId === task.statusId &&
      transition.approvalRules.length > 0,
  );
  if (guarded.length === 0) {
    return { approvalActions: [], blockedStatusIds: [] as number[] };
  }

  const ctx = await approverContext(projectId, userId, task);
  const approvalActions: Array<{ toStatusId: number; rejectStatusId: number }> =
    [];
  const blockedStatusIds: number[] = [];
  for (const transition of guarded) {
    const matched = matchingApprovalRules(transition.approvalRules, ctx);
    if (matched.length > 0) {
      approvalActions.push({
        toStatusId: transition.toStatusId,
        rejectStatusId: matched[0].onRejectStatusId,
      });
    } else {
      blockedStatusIds.push(transition.toStatusId);
    }
  }
  return { approvalActions, blockedStatusIds };
}

function assertStatusMove(
  workflow: {
    transitionMode: WorkflowTransitionMode;
    transitions: { fromStatusId: number; toStatusId: number }[];
  },
  fromStatusId: number,
  toStatusId: number,
) {
  if (
    fromStatusId === toStatusId ||
    workflow.transitionMode === WorkflowTransitionMode.FREE
  ) {
    return;
  }

  const allowed = workflow.transitions.some(
    (transition) =>
      transition.fromStatusId === fromStatusId &&
      transition.toStatusId === toStatusId,
  );
  if (!allowed) {
    throw new AppError(400, "Không có chuyển trạng thái cho bước này");
  }
}

export async function updateProjectTaskStatus(
  projectId: number,
  taskId: number,
  userId: number,
  input: UpdateProjectTaskStatusInput,
) {
  await assertCanView(projectId, userId);
  const current = await projectTaskRepository.findProjectTaskDetail(
    projectId,
    taskId,
  );
  if (!current) {
    throw new AppError(404, "Không tìm thấy công việc");
  }
  if (current.statusId === input.statusId) {
    if (!(await taskAccess(projectId, userId, current)).canChangeStatus) {
      throw new AppError(403, "Bạn không có quyền thực hiện thao tác này");
    }
    return loadDetail(projectId, taskId, userId);
  }
  // Người duyệt hợp lệ của đúng bước chuyển này được chuyển dù không liên quan tới task;
  // người khác phải là PM, người tạo, người phụ trách hoặc giám sát.
  const isApprover = await isTransitionApprover(
    projectId,
    userId,
    current,
    input.statusId,
  );
  if (
    !isApprover &&
    !(await taskAccess(projectId, userId, current)).canChangeStatus
  ) {
    throw new AppError(403, "Bạn không có quyền thực hiện thao tác này");
  }

  const status = await projectTaskRepository.findStatusInWorkflow(
    current.workflowId,
    input.statusId,
  );
  if (!status) {
    throw new AppError(400, "Trạng thái không hợp lệ");
  }

  assertStatusMove(current.workflow, current.statusId, input.statusId);
  await assertTransitionApprover(projectId, userId, current, input.statusId);

  const nextCompletedAt = resolveCompletedAt(
    status.category,
    current.status.category,
    current.completedAt,
  );
  const assigneeIds = current.members
    .filter((member) => member.taskRole === TemplateTaskRole.ASSIGNEE)
    .map((member) => member.userId);

  await prisma.$transaction(async (tx) => {
    const fromStatus = await loadTaskStatusSnapshot(tx, taskId);
    await projectTaskRepository.updateProjectTaskStatus(
      tx,
      taskId,
      input.statusId,
      userId,
      nextCompletedAt,
    );
    if (fromStatus.id === input.statusId) return;
    await recordTaskStatusChanged(
      tx,
      {
        actorId: userId,
        taskId,
        taskCode: current.code,
        projectId,
        departmentId: null,
      },
      {
        from: fromStatus,
        to: await loadStatusSnapshot(tx, input.statusId),
        workflowId: current.workflowId,
        assigneeIds,
        reason: "status_update",
      },
    );
  });
  return loadDetail(projectId, taskId, userId);
}

export async function deleteProjectTask(
  projectId: number,
  taskId: number,
  userId: number,
) {
  await assertCanView(projectId, userId);
  const current = await projectTaskRepository.findProjectTaskDetail(
    projectId,
    taskId,
  );
  if (!current) {
    throw new AppError(404, "Không tìm thấy công việc");
  }
  if (!(await taskAccess(projectId, userId, current)).canEdit) {
    throw new AppError(403, "Bạn không có quyền thực hiện thao tác này");
  }

  await prisma.$transaction(async (tx) => {
    await recordTaskDeleted(
      tx,
      {
        actorId: userId,
        taskId,
        taskCode: current.code,
        projectId,
        departmentId: null,
      },
      { title: current.title, status: snapshotOf(current.status) },
    );
    await projectTaskRepository.deleteProjectTask(tx, taskId);
  });

  return { id: taskId };
}

async function assertTaskInProject(projectId: number, taskId: number) {
  const task = await projectTaskRepository.findProjectTaskDetail(
    projectId,
    taskId,
  );
  if (!task) {
    throw new AppError(404, "Không tìm thấy công việc");
  }
}

export async function listTaskComments(
  projectId: number,
  taskId: number,
  userId: number,
) {
  await assertCanView(projectId, userId);
  await assertTaskInProject(projectId, taskId);
  const comments = await projectTaskRepository.listTaskComments(taskId);
  const [avatarUrls, fileUrls] = await Promise.all([
    avatarUrlMap(comments.map((comment) => comment.user.profile?.avatarKey)),
    avatarUrlMap(
      comments.flatMap((comment) =>
        comment.attachments.map((file) => file.fileKey),
      ),
    ),
  ]);
  return comments.map((comment) =>
    mapTaskComment(comment, avatarUrls, fileUrls),
  );
}

export async function listTaskAttachments(
  projectId: number,
  taskId: number,
  userId: number,
) {
  await assertCanView(projectId, userId);
  await assertTaskInProject(projectId, taskId);
  const rows = await projectTaskRepository.listTaskAttachments(taskId);
  const urls = await avatarUrlMap(rows.map((row) => row.fileKey));
  const images = [];
  const files = [];
  for (const row of rows) {
    const item = mapStoredFile(row, urls);
    if (row.source === "DESCRIPTION") images.push(item);
    else files.push(item);
  }
  return { images, files };
}

export async function createTaskComment(
  projectId: number,
  taskId: number,
  userId: number,
  input: CreateProjectTaskCommentInput,
) {
  await assertCanView(projectId, userId);
  await assertMember(projectId, userId);
  await assertTaskInProject(projectId, taskId);
  let comment;
  try {
    comment = await projectTaskRepository.createTaskComment(
      taskId,
      userId,
      input.content,
      [...new Set(input.attachmentIds)],
      (created) => ({
        action: AUDIT_ACTIONS.TASK_COMMENTED,
        actorId: userId,
        entityType: "task",
        entityId: taskId,
        projectId,
        data: {
          commentId: created.id,
          length: input.content.length,
          attachmentCount: new Set(input.attachmentIds).size,
        },
      }),
    );
  } catch (error) {
    attachmentFailure(error);
  }
  const [avatarUrls, fileUrls] = await Promise.all([
    avatarUrlMap([comment.user.profile?.avatarKey]),
    avatarUrlMap(comment.attachments.map((file) => file.fileKey)),
  ]);
  return mapTaskComment(comment, avatarUrls, fileUrls);
}

/**
 * Người duyệt từ chối bước chuyển (current -> toStatusId): task về trạng thái onRejectStatus
 * của quy tắc mà người đó thỏa. Chỉ người duyệt hợp lệ của đúng bước chuyển đó được từ chối.
 */
export async function rejectProjectTask(
  projectId: number,
  taskId: number,
  userId: number,
  input: RejectProjectTaskInput,
) {
  await assertCanView(projectId, userId);
  const current = await projectTaskRepository.findProjectTaskDetail(
    projectId,
    taskId,
  );
  if (!current) {
    throw new AppError(404, "Không tìm thấy công việc");
  }

  const rules = await projectTaskRepository.findTransitionApprovalRules(
    current.workflowId,
    current.statusId,
    input.toStatusId,
  );
  if (rules.length === 0) {
    throw new AppError(
      400,
      "Bước chuyển này không có quy tắc duyệt để từ chối",
    );
  }

  const ctx = await approverContext(projectId, userId, current);
  const matched = matchingApprovalRules(rules, ctx);
  if (matched.length === 0) {
    throw new AppError(
      403,
      "Bạn không thuộc nhóm được duyệt bước chuyển trạng thái này",
    );
  }

  const rejectStatusId = matched[0].onRejectStatusId;
  if (rejectStatusId === current.statusId) {
    return loadDetail(projectId, taskId, userId);
  }
  const status = await projectTaskRepository.findStatusInWorkflow(
    current.workflowId,
    rejectStatusId,
  );
  if (!status) {
    throw new AppError(400, "Trạng thái từ chối không hợp lệ");
  }

  const nextCompletedAt = resolveCompletedAt(
    status.category,
    current.status.category,
    current.completedAt,
  );
  const assigneeIds = current.members
    .filter((member) => member.taskRole === TemplateTaskRole.ASSIGNEE)
    .map((member) => member.userId);

  await prisma.$transaction(async (tx) => {
    const fromStatus = await loadTaskStatusSnapshot(tx, taskId);
    await projectTaskRepository.updateProjectTaskStatus(
      tx,
      taskId,
      rejectStatusId,
      userId,
      nextCompletedAt,
    );
    if (fromStatus.id === rejectStatusId) return;
    await recordTaskStatusChanged(
      tx,
      {
        actorId: userId,
        taskId,
        taskCode: current.code,
        projectId,
        departmentId: null,
      },
      {
        from: fromStatus,
        to: await loadStatusSnapshot(tx, rejectStatusId),
        workflowId: current.workflowId,
        assigneeIds,
        reason: "rejected",
      },
    );
  });
  return loadDetail(projectId, taskId, userId);
}

export async function getProjectTaskHistory(
  projectId: number,
  taskId: number,
  userId: number,
) {
  await assertCanView(projectId, userId);
  await assertTaskInProject(projectId, taskId);
  return buildTaskHistory(projectId, taskId);
}
