import {
  Prisma,
  ProjectPriority,
  TemplateTaskRole,
  WorkflowStatusCategory,
} from "@prisma/client";
import * as memberRepository from "@/modules/department/department-member.repository";
import {
  mapDepartmentTaskConfig,
  mapDepartmentTaskDetail,
  mapDepartmentTaskListItem,
} from "@/modules/department/department-task.mapper";
import * as taskRepository from "@/modules/department/department-task.repository";
import type { CreateProjectTaskCommentInput } from "@/modules/project/project.schema";
import type {
  SaveDepartmentTaskConfigInput,
  SaveDepartmentTaskInput,
  UpdateDepartmentTaskStatusInput,
} from "@/modules/department/department-task.schema";
import * as projectTaskRepository from "@/modules/project/project-task.repository";
import type { TaskMemberWrite } from "@/modules/project/project-task.repository";
import {
  assertDates,
  attachmentFailure,
  avatarUrlMap,
  mapStoredFile,
  mapTaskComment,
  presentDescription,
  resolveCompletedAt,
  storedDescription,
  toDate,
} from "@/modules/project/task-common";
import { AppError } from "@/shared/errors/app-error";
import {
  assertDepartmentInScope,
  can,
  resolveDepartmentScope,
  type Permission,
  type PermissionActor,
} from "@/shared/permissions";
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
import prisma from "@/shared/utils/prisma";
import { buildTaskHistory } from "@/modules/project/services/task-history.service";

const STATUS_IN_USE = "Trạng thái đang có công việc, không thể xóa";
const STATUS_NAME_TAKEN = "Tên trạng thái bị trùng";
const MAX_STATUS_KEY_LENGTH = 40;

function isUniqueError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

async function requireDepartment(
  actor: PermissionActor,
  departmentId: number,
  permission: Permission,
) {
  const scope = resolveDepartmentScope(actor, permission);
  assertDepartmentInScope(scope, departmentId);

  const department = await memberRepository.findDepartmentById(departmentId);
  if (!department) {
    throw new AppError(404, "Phòng ban không tồn tại");
  }
  return department;
}

function isAssignee(
  task: { members: Array<{ taskRole: string; user: { id: number } }> },
  userId: number,
) {
  return task.members.some(
    (member) =>
      member.taskRole === TemplateTaskRole.ASSIGNEE &&
      member.user.id === userId,
  );
}

async function ensureWorkflow(departmentId: number) {
  const existing = await taskRepository.findWorkflowByDepartment(departmentId);
  if (existing) return existing;
  try {
    return await taskRepository.createDefaultWorkflow(departmentId);
  } catch (error) {
    if (!isUniqueError(error)) throw error;
    const created = await taskRepository.findWorkflowByDepartment(departmentId);
    if (created) return created;
    throw error;
  }
}

async function resolveStatus(
  tx: Prisma.TransactionClient,
  workflowId: number,
  statusId: number | null | undefined,
) {
  if (statusId == null) {
    const initial = await taskRepository.findInitialStatus(tx, workflowId);
    if (!initial) {
      throw new AppError(400, "Quy trình chưa có trạng thái bắt đầu");
    }
    return initial;
  }
  const status = await taskRepository.findWorkflowStatus(
    tx,
    workflowId,
    statusId,
  );
  if (!status) throw new AppError(400, "Trạng thái không hợp lệ");
  return status;
}

async function assertAssignee(
  tx: Prisma.TransactionClient,
  departmentId: number,
  assigneeId: number | null,
) {
  if (assigneeId == null) return;
  const users = await taskRepository.findDepartmentUserIds(tx, departmentId, [
    assigneeId,
  ]);
  if (users.length !== 1) {
    throw new AppError(400, "Người thực hiện không thuộc phòng ban");
  }
}

function memberRows(
  taskId: number,
  assigneeId: number | null,
  reporterId: number,
): TaskMemberWrite[] {
  return [
    ...(assigneeId != null
      ? [
          {
            taskId,
            userId: assigneeId,
            taskRole: TemplateTaskRole.ASSIGNEE,
            projectRoleId: null,
          },
        ]
      : []),
    {
      taskId,
      userId: reporterId,
      taskRole: TemplateTaskRole.REPORTER,
      projectRoleId: null,
    },
  ];
}

async function loadDetail(
  department: { id: number; name: string },
  taskId: number,
  actor: PermissionActor,
) {
  const task = await taskRepository.findDepartmentTaskDetail(
    department.id,
    taskId,
  );
  if (!task) throw new AppError(404, "Không tìm thấy công việc");

  const rows = await projectTaskRepository.listTaskAttachments(taskId);
  const [fileUrls, avatarUrls] = await Promise.all([
    avatarUrlMap(rows.map((row) => row.fileKey)),
    avatarUrlMap(task.members.map((member) => member.user.profile?.avatarKey)),
  ]);
  const attachments = rows
    .filter((row) => row.source === "FILE")
    .map((row) => mapStoredFile(row, fileUrls));

  const detail = mapDepartmentTaskDetail(task, avatarUrls);
  return {
    ...detail,
    department: { id: department.id, name: department.name },
    description: await presentDescription(detail.description),
    attachments,
    // Manager quản lý mọi việc của phòng; Employee chỉ tự đổi trạng thái việc được giao.
    canEdit: can(actor.role, "department.tasks.manage"),
    canChangeStatus:
      can(actor.role, "department.tasks.manage") ||
      (can(actor.role, "department.tasks.update_assigned_status") &&
        isAssignee(task, actor.id)),
  };
}

export async function listTasks(actor: PermissionActor, departmentId: number) {
  const department = await requireDepartment(
    actor,
    departmentId,
    "department.tasks.view",
  );
  const [tasks, members] = await Promise.all([
    taskRepository.listDepartmentTasks(department.id),
    memberRepository.findMembers(department.id),
  ]);
  const avatarUrls = await avatarUrlMap(
    tasks.map((task) => task.members[0]?.user.profile?.avatarKey),
  );
  return {
    department: { id: department.id, name: department.name },
    tasks: tasks.map((task) => mapDepartmentTaskListItem(task, avatarUrls)),
    members: members.map((member) => ({
      id: member.id,
      name: member.fullName,
    })),
  };
}

export async function getTask(
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
) {
  const department = await requireDepartment(
    actor,
    departmentId,
    "department.tasks.view",
  );
  return loadDetail(department, taskId, actor);
}

export async function createTask(
  actor: PermissionActor,
  departmentId: number,
  input: SaveDepartmentTaskInput,
) {
  const department = await requireDepartment(
    actor,
    departmentId,
    "department.tasks.manage",
  );
  assertDates(input.startDate, input.dueDate);
  const workflow = await ensureWorkflow(department.id);

  let taskId: number;
  try {
    taskId = await prisma.$transaction(
      async (tx) => {
        const status = await resolveStatus(tx, workflow.id, input.statusId);
        await assertAssignee(tx, department.id, input.assigneeId);

        const completedAt =
          status.category === WorkflowStatusCategory.DONE ? new Date() : null;
        const description = await storedDescription(
          tx,
          actor.id,
          null,
          input.description,
        );
        const codes = await taskRepository.allocateTaskCodes(
          tx,
          department.id,
          1,
        );
        const task = await taskRepository.createDepartmentTask(tx, {
          departmentId: department.id,
          code: codes[0],
          title: input.title,
          description: description.html,
          workflowId: workflow.id,
          statusId: status.id,
          priority: input.priority as ProjectPriority,
          startDate: toDate(input.startDate),
          dueDate: toDate(input.dueDate),
          estimatedMinutes: input.estimatedMinutes,
          createdById: actor.id,
          completedAt,
        });
        await projectTaskRepository.claimTaskAttachments(
          tx,
          task.id,
          actor.id,
          "DESCRIPTION",
          description.imageIds,
        );
        await projectTaskRepository.claimTaskAttachments(
          tx,
          task.id,
          actor.id,
          "FILE",
          [...new Set(input.attachmentIds ?? [])],
        );
        await projectTaskRepository.createTaskMembers(
          tx,
          memberRows(task.id, input.assigneeId, actor.id),
        );

        await recordTaskCreated(
          tx,
          {
            actorId: actor.id,
            taskId: task.id,
            taskCode: codes[0],
            projectId: null,
            departmentId: department.id,
          },
          {
            title: input.title,
            status: await loadStatusSnapshot(tx, status.id),
            workflowId: workflow.id,
            taskTypeId: null,
            priority: input.priority,
          },
        );

        return task.id;
      },
      { timeout: 15000 },
    );
  } catch (error) {
    attachmentFailure(error);
  }

  return loadDetail(department, taskId, actor);
}

export async function updateTask(
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
  input: SaveDepartmentTaskInput,
) {
  const department = await requireDepartment(
    actor,
    departmentId,
    "department.tasks.manage",
  );
  const current = await taskRepository.findDepartmentTaskDetail(
    department.id,
    taskId,
  );
  if (!current) throw new AppError(404, "Không tìm thấy công việc");
  assertDates(input.startDate, input.dueDate);
  const workflow = await ensureWorkflow(department.id);
  const reporterId =
    current.members.find(
      (member) => member.taskRole === TemplateTaskRole.REPORTER,
    )?.user.id ?? actor.id;

  try {
    await prisma.$transaction(
      async (tx) => {
        const status = await resolveStatus(
          tx,
          workflow.id,
          input.statusId ?? current.statusId,
        );
        await assertAssignee(tx, department.id, input.assigneeId);

        const completedAt = resolveCompletedAt(
          status.category,
          current.status.category,
          current.completedAt,
        );
        const description = await storedDescription(
          tx,
          actor.id,
          taskId,
          input.description,
        );

        const fromStatus = await loadTaskStatusSnapshot(tx, taskId);
        const oldAssigneeIds = current.members
          .filter((member) => member.taskRole === TemplateTaskRole.ASSIGNEE)
          .map((member) => member.user.id);

        await taskRepository.updateDepartmentTask(tx, taskId, {
          title: input.title,
          description: description.html,
          statusId: status.id,
          priority: input.priority as ProjectPriority,
          startDate: toDate(input.startDate),
          dueDate: toDate(input.dueDate),
          estimatedMinutes: input.estimatedMinutes,
          updatedById: actor.id,
          completedAt,
        });
        await projectTaskRepository.claimTaskAttachments(
          tx,
          taskId,
          actor.id,
          "DESCRIPTION",
          description.imageIds,
        );
        if (input.attachmentIds) {
          await projectTaskRepository.claimTaskAttachments(
            tx,
            taskId,
            actor.id,
            "FILE",
            [...new Set(input.attachmentIds)],
          );
        }
        await projectTaskRepository.replaceTaskMembers(
          tx,
          taskId,
          memberRows(taskId, input.assigneeId, reporterId),
        );

        const base = {
          actorId: actor.id,
          taskId,
          taskCode: current.code,
          projectId: null,
          departmentId: department.id,
        };
        const newAssigneeIds =
          input.assigneeId != null ? [input.assigneeId] : [];

        const toStatus = await loadStatusSnapshot(tx, status.id);
        if (toStatus.id !== fromStatus.id) {
          await recordTaskStatusChanged(tx, base, {
            from: fromStatus,
            to: toStatus,
            workflowId: workflow.id,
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
          },
          {
            title: input.title,
            priority: input.priority,
            startDate: toDate(input.startDate),
            dueDate: toDate(input.dueDate),
            estimatedMinutes: input.estimatedMinutes,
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

  return loadDetail(department, taskId, actor);
}

export async function updateTaskStatus(
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
  input: UpdateDepartmentTaskStatusInput,
) {
  const department = await requireDepartment(
    actor,
    departmentId,
    "department.tasks.update_assigned_status",
  );
  const current = await taskRepository.findDepartmentTaskDetail(
    department.id,
    taskId,
  );
  if (!current) throw new AppError(404, "Không tìm thấy công việc");
  // Manager đổi trạng thái mọi việc của phòng; Employee chỉ việc được giao cho mình.
  if (
    !can(actor.role, "department.tasks.manage") &&
    !isAssignee(current, actor.id)
  ) {
    throw new AppError(
      403,
      "Bạn chỉ được đổi trạng thái công việc được giao cho mình",
    );
  }
  if (current.statusId === input.statusId) {
    return loadDetail(department, taskId, actor);
  }

  const workflow = await ensureWorkflow(department.id);
  const status = await taskRepository.findStatusInWorkflow(
    workflow.id,
    input.statusId,
  );
  if (!status) throw new AppError(400, "Trạng thái không hợp lệ");

  const nextCompletedAt = resolveCompletedAt(
    status.category,
    current.status.category,
    current.completedAt,
  );
  const assigneeIds = current.members
    .filter((member) => member.taskRole === TemplateTaskRole.ASSIGNEE)
    .map((member) => member.user.id);

  await prisma.$transaction(async (tx) => {
    const fromStatus = await loadTaskStatusSnapshot(tx, taskId);
    await taskRepository.updateTaskStatus(
      tx,
      taskId,
      status.id,
      actor.id,
      nextCompletedAt,
    );
    if (fromStatus.id === status.id) return;
    await recordTaskStatusChanged(
      tx,
      {
        actorId: actor.id,
        taskId,
        taskCode: current.code,
        projectId: null,
        departmentId: department.id,
      },
      {
        from: fromStatus,
        to: await loadStatusSnapshot(tx, status.id),
        workflowId: workflow.id,
        assigneeIds,
        reason: "status_update",
      },
    );
  });
  return loadDetail(department, taskId, actor);
}

export async function deleteTask(
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
) {
  const department = await requireDepartment(
    actor,
    departmentId,
    "department.tasks.manage",
  );
  const current = await taskRepository.findDepartmentTaskDetail(
    department.id,
    taskId,
  );
  if (!current) throw new AppError(404, "Không tìm thấy công việc");

  await prisma.$transaction(async (tx) => {
    await recordTaskDeleted(
      tx,
      {
        actorId: actor.id,
        taskId,
        taskCode: current.code,
        projectId: null,
        departmentId: department.id,
      },
      { title: current.title, status: snapshotOf(current.status) },
    );
    await taskRepository.deleteDepartmentTask(tx, taskId);
  });

  return { id: taskId };
}

function statusKey(name: string, taken: Set<string>) {
  const base =
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/gi, "d")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, MAX_STATUS_KEY_LENGTH) || "status";

  let key = base;
  let suffix = 2;
  while (taken.has(key)) {
    key = `${base}_${suffix}`;
    suffix += 1;
  }
  taken.add(key);
  return key;
}

function assertStatusRules(
  statuses: SaveDepartmentTaskConfigInput["statuses"],
) {
  for (const status of statuses) {
    const category = status.category as WorkflowStatusCategory;
    if (status.isInitial && status.isFinal) {
      throw new AppError(
        400,
        "Trạng thái không thể vừa là bắt đầu vừa là kết thúc",
      );
    }
    if (status.isInitial && category !== WorkflowStatusCategory.TODO) {
      throw new AppError(400, "Trạng thái bắt đầu phải có nhóm Cần làm");
    }
    if (
      status.isFinal &&
      category !== WorkflowStatusCategory.DONE &&
      category !== WorkflowStatusCategory.CANCELLED
    ) {
      throw new AppError(
        400,
        "Trạng thái kết thúc phải có nhóm Hoàn thành hoặc Hủy",
      );
    }
  }

  if (statuses.filter((status) => status.isInitial).length !== 1) {
    throw new AppError(400, "Cần đúng một trạng thái bắt đầu");
  }
  if (!statuses.some((status) => status.category === "DONE")) {
    throw new AppError(400, "Cần ít nhất một trạng thái thuộc nhóm Hoàn thành");
  }

  const names = statuses.map((status) => status.name.toLowerCase());
  if (new Set(names).size !== names.length) {
    throw new AppError(400, STATUS_NAME_TAKEN);
  }
}

async function loadTaskConfig(departmentId: number) {
  const workflow = await ensureWorkflow(departmentId);
  const grouped = await taskRepository.groupTaskCountsByStatus(departmentId);
  const counts = new Map(grouped.map((row) => [row.statusId, row._count._all]));
  return mapDepartmentTaskConfig(workflow, counts);
}

export async function getTaskConfig(
  actor: PermissionActor,
  departmentId: number,
) {
  const department = await requireDepartment(
    actor,
    departmentId,
    "department.tasks.view",
  );
  return loadTaskConfig(department.id);
}

export async function saveTaskConfig(
  actor: PermissionActor,
  departmentId: number,
  input: SaveDepartmentTaskConfigInput,
) {
  const department = await requireDepartment(
    actor,
    departmentId,
    "department.tasks.manage",
  );
  const workflow = await ensureWorkflow(department.id);
  assertStatusRules(input.statuses);

  const existing = new Map(
    workflow.statuses.map((status) => [status.id, status]),
  );
  const keptIds = new Set<number>();
  for (const status of input.statuses) {
    if (status.id == null) continue;
    if (!existing.has(status.id) || keptIds.has(status.id)) {
      throw new AppError(400, "Trạng thái không hợp lệ");
    }
    keptIds.add(status.id);
  }

  const removedIds = workflow.statuses
    .filter((status) => !keptIds.has(status.id))
    .map((status) => status.id);
  if (removedIds.length > 0) {
    const grouped = await taskRepository.groupTaskCountsByStatus(department.id);
    if (grouped.some((row) => removedIds.includes(row.statusId))) {
      throw new AppError(400, STATUS_IN_USE);
    }
  }

  const takenKeys = new Set(workflow.statuses.map((status) => status.key));

  try {
    await prisma.$transaction(async (tx) => {
      await taskRepository.updateWorkflow(
        tx,
        workflow.id,
        input.name,
        input.description || null,
      );
      if (removedIds.length > 0) {
        await taskRepository.deleteStatuses(tx, workflow.id, removedIds);
      }

      for (const [index, status] of input.statuses.entries()) {
        const data = {
          name: status.name,
          category: status.category as WorkflowStatusCategory,
          color: status.color,
          isInitial: status.isInitial,
          isFinal: status.isFinal,
          sortOrder: index,
        };

        if (status.id == null) {
          await taskRepository.createStatus(
            tx,
            workflow.id,
            statusKey(status.name, takenKeys),
            data,
          );
          continue;
        }

        const before = existing.get(status.id)!;
        await taskRepository.updateStatus(tx, status.id, data);
        const wasDone = before.category === WorkflowStatusCategory.DONE;
        const isDone = data.category === WorkflowStatusCategory.DONE;
        if (wasDone !== isDone) {
          await taskRepository.syncCompletedAtForStatus(tx, status.id, isDone);
        }
      }
    });
  } catch (error) {
    if (isUniqueError(error)) throw new AppError(409, STATUS_NAME_TAKEN);
    throw error;
  }

  return loadTaskConfig(department.id);
}

async function assertTaskInDepartment(
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
  permission: Permission,
) {
  const department = await requireDepartment(actor, departmentId, permission);
  const task = await taskRepository.findDepartmentTaskDetail(
    department.id,
    taskId,
  );
  if (!task) throw new AppError(404, "Không tìm thấy công việc");
}

export async function listTaskComments(
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
) {
  await assertTaskInDepartment(
    actor,
    departmentId,
    taskId,
    "department.tasks.view",
  );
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
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
) {
  await assertTaskInDepartment(
    actor,
    departmentId,
    taskId,
    "department.tasks.view",
  );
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
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
  input: CreateProjectTaskCommentInput,
) {
  await assertTaskInDepartment(
    actor,
    departmentId,
    taskId,
    "department.tasks.comment",
  );
  let comment;
  try {
    comment = await projectTaskRepository.createTaskComment(
      taskId,
      actor.id,
      input.content,
      [...new Set(input.attachmentIds)],
      (created) => ({
        action: AUDIT_ACTIONS.TASK_COMMENTED,
        actorId: actor.id,
        entityType: "task",
        entityId: taskId,
        departmentId,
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

export async function getTaskHistory(
  actor: PermissionActor,
  departmentId: number,
  taskId: number,
) {
  await assertTaskInDepartment(
    actor,
    departmentId,
    taskId,
    "department.tasks.view",
  );
  return buildTaskHistory(0, taskId);
}
