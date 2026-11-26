import prisma from "@/shared/utils/prisma";
import {
  Prisma,
  ProjectStatus,
  ProjectTemplate,
  ProjectTemplateStatus,
} from "@prisma/client";
import { mapTemplateOptions } from "@/modules/project/project.mapper";
import { CreateProjectSchema, UpdateProjectSchema } from "./project.schema";
import { AppError } from "@/shared/errors/app-error";
import { recordEvent, type AuditEventInput } from "@/shared/audit";
import {
  buildProjectVisibilityWhere,
  loadActor,
  type ProjectMembershipFilter,
} from "@/shared/permissions/project-access";

type AuditSpec<T> = AuditEventInput | ((result: T) => AuditEventInput);

/** Chạy thao tác và ghi audit trong cùng một transaction: cùng thành công hoặc cùng huỷ. */
function withAudit<T>(
  run: (tx: Prisma.TransactionClient) => Promise<T>,
  audit: AuditSpec<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const result = await run(tx);
    await recordEvent(tx, typeof audit === "function" ? audit(result) : audit);
    return result;
  });
}

// Helper functions
function getMappedId(
  map: Map<number, number>,
  sourceId: number,
  message: string,
): number {
  const targetId = map.get(sourceId);

  if (targetId === undefined) {
    throw new AppError(500, message);
  }

  return targetId;
}

// Điều kiện "dự án người này nhìn thấy" theo role hệ thống (ma trận quyền) và thành viên.
async function visibleWhere(
  userId: number,
  keyword?: string,
  membership: ProjectMembershipFilter = "all",
) {
  const actor = await loadActor(userId);
  return {
    AND: [
      keyword ? { name: { contains: keyword } } : {},
      buildProjectVisibilityWhere(actor, membership),
    ],
  };
}

export async function getTemplateOptions() {
  const templates = await prisma.projectTemplate.findMany({
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      workflows: {
        where: { isDefault: true },
        take: 1,
        select: {
          name: true,
          statuses: {
            select: { name: true },
          },
        },
      },
    },
    where: {
      status: ProjectTemplateStatus.ACTIVE,
    },
  });
  return mapTemplateOptions(templates);
}

export async function findTemplateForClone(templateId: number) {
  const template = await prisma.projectTemplate.findUnique({
    where: {
      id: +templateId,
    },
    select: {
      id: true,
      status: true,
      version: true,
      projectRoles: {
        select: {
          id: true,
          key: true,
          name: true,
          description: true,
          sortOrder: true,
        },
      },
      taskTypes: {
        select: {
          id: true,
          workflowId: true,
          name: true,
          key: true,
          description: true,
          sortOrder: true,
          isActive: true,
        },
      },
      workflows: {
        select: {
          id: true,
          name: true,
          description: true,
          isDefault: true,
          transitionMode: true,
          statuses: {
            select: {
              id: true,
              name: true,
              key: true,
              description: true,
              sortOrder: true,
              category: true,
              color: true,
              isInitial: true,
              isFinal: true,
            },
          },
          transitions: {
            select: {
              id: true,
              fromStatusId: true,
              toStatusId: true,
              name: true,
              isActive: true,
              approvalRules: {
                select: {
                  id: true,
                  approverType: true,
                  projectRoleId: true,
                  taskRole: true,
                  minApprovals: true,
                  onRejectStatusId: true,
                },
              },
            },
          },
        },
      },
    },
  });
  return template;
}

export async function createProjectFromTemplate(
  tx: Prisma.TransactionClient,
  input: CreateProjectSchema,
  userId: number,
  template: NonNullable<Awaited<ReturnType<typeof findTemplateForClone>>>,
  options: { departmentId: number | null; projectManagerId: number },
) {
  const project = await tx.project.create({
    data: {
      name: input.name,
      description: input.description,
      visibility: input.visibility,
      priority: input.priority,
      isUrgent: input.isUrgent,
      startDate: input.startDate
        ? new Date(`${input.startDate}T00:00:00.000Z`)
        : new Date(),
      endDate: input.endDate
        ? new Date(`${input.endDate}T00:00:00.000Z`)
        : new Date(),
      templateId: input.templateId,
      templateVersion: template?.version ?? 1,
      createdById: userId,
      updatedById: userId,
      departmentId: options.departmentId,
      status: ProjectStatus.IN_PROGRESS,
    },
  });

  const roleMap = new Map<number, number>();

  for (const templateRole of template.projectRoles) {
    const projectRole = await tx.projectRole.create({
      data: {
        key: templateRole.key,
        name: templateRole.name,
        description: templateRole.description,
        sortOrder: templateRole.sortOrder,
        projectId: project.id,
      },
    });
    roleMap.set(templateRole.id, projectRole.id);
  }

  const workflowMap = new Map<number, number>();
  const statusMap = new Map<number, number>();
  const transitionMap = new Map<number, number>();

  for (const templateWorkflow of template.workflows) {
    const projectWorkflow = await tx.workflow.create({
      data: {
        name: templateWorkflow.name,
        description: templateWorkflow.description,
        isDefault: templateWorkflow.isDefault,
        transitionMode: templateWorkflow.transitionMode,
        projectId: project.id,
      },
    });
    workflowMap.set(templateWorkflow.id, projectWorkflow.id);
    for (const templateStatus of templateWorkflow.statuses) {
      const projectStatus = await tx.workflowStatus.create({
        data: {
          name: templateStatus.name,
          key: templateStatus.key,
          category: templateStatus.category,
          description: templateStatus.description,
          sortOrder: templateStatus.sortOrder,
          workflowId: projectWorkflow.id,
        },
      });
      statusMap.set(templateStatus.id, projectStatus.id);
    }
    for (const templateTransition of templateWorkflow.transitions) {
      const projectTransition = await tx.projectWorkflowTransition.create({
        data: {
          name: templateTransition.name,
          fromStatusId: getMappedId(
            statusMap,
            templateTransition.fromStatusId,
            `Status ${templateTransition.fromStatusId} not found`,
          ),
          toStatusId: getMappedId(
            statusMap,
            templateTransition.toStatusId,
            `Status ${templateTransition.toStatusId} not found`,
          ),
          workflowId: projectWorkflow.id,
        },
      });
      transitionMap.set(templateTransition.id, projectTransition.id);
      for (const templateApprovalRule of templateTransition.approvalRules) {
        await tx.projectApprovalRule.create({
          data: {
            transitionId: projectTransition.id,
            approverType: templateApprovalRule.approverType,
            projectRoleId:
              templateApprovalRule.projectRoleId === null
                ? null
                : (roleMap.get(templateApprovalRule.projectRoleId) ?? null),
            taskRole: templateApprovalRule.taskRole ?? null,
            minApprovals: templateApprovalRule.minApprovals,
            onRejectStatusId: getMappedId(
              statusMap,
              templateApprovalRule.onRejectStatusId,
              `Status ${templateApprovalRule.onRejectStatusId} not found`,
            ),
          },
        });
      }
    }
  }

  // copy task type
  for (const templateTaskType of template.taskTypes) {
    await tx.projectTaskType.create({
      data: {
        name: templateTaskType.name,
        key: templateTaskType.key,
        description: templateTaskType.description,
        sortOrder: templateTaskType.sortOrder,
        isActive: templateTaskType.isActive,
        projectId: project.id,
        workflowId:
          templateTaskType.workflowId === null
            ? null
            : (workflowMap.get(templateTaskType.workflowId) ?? null),
      },
    });
  }

  const copiedManager = template.projectRoles.find(
    (role) => role.key === "PROJECT_MANAGER",
  );

  let projectManagerRoleId = copiedManager
    ? roleMap.get(copiedManager.id)
    : undefined;

  if (copiedManager && projectManagerRoleId === undefined) {
    throw new AppError(500, "Project manager role was not copied");
  }

  if (projectManagerRoleId === undefined) {
    const usedNames = new Set(template.projectRoles.map((role) => role.name));
    let name = "Project Manager";
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `Project Manager ${suffix}`;
      suffix += 1;
    }

    const createdRole = await tx.projectRole.create({
      data: {
        key: "PROJECT_MANAGER",
        name,
        sortOrder: 0,
        projectId: project.id,
      },
    });
    projectManagerRoleId = createdRole.id;
  }

  // Người tạo (Giám đốc/Manager) chỉ là người xem; PM do người tạo chỉ định
  // (có thể chính họ) mới là thành viên và quản lý dự án.
  await tx.projectMember.create({
    data: {
      projectId: project.id,
      userId: options.projectManagerId,
      projectRoleId: projectManagerRoleId,
      joinedAt: new Date(),
    },
  });

  return project.id;
}

export async function getProjectList(params: {
  userId: number;
  keyword?: string;
  membership?: "all" | "joined" | "view";
  skip: number;
  take: number;
}) {
  return prisma.project.findMany({
    where: await visibleWhere(params.userId, params.keyword, params.membership),
    orderBy: { createdAt: "desc" },
    skip: params.skip,
    take: params.take,
    select: {
      id: true,
      name: true,
      description: true,
      visibility: true,
      priority: true,
      status: true,
      isUrgent: true,
      startDate: true,
      endDate: true,
      template: { select: { name: true } },
      workflows: {
        where: { isDefault: true },
        take: 1,
        select: { name: true },
      },
      members: { select: { userId: true } },
    },
  });
}

export async function countVisibleProjects(
  userId: number,
  keyword?: string,
  membership?: "all" | "joined" | "view",
) {
  return prisma.project.count({
    where: await visibleWhere(userId, keyword, membership),
  });
}

const projectDetailSelect = {
  id: true,
  name: true,
  description: true,
  visibility: true,
  priority: true,
  status: true,
  isUrgent: true,
  startDate: true,
  endDate: true,
  templateId: true,
  templateVersion: true,
  createdById: true,
  departmentId: true,
  createdAt: true,
  updatedAt: true,
  template: { select: { name: true } },
  createdBy: { select: { id: true, fullName: true } },
  workflows: {
    where: { isDefault: true },
    take: 1,
    select: {
      name: true,
      statuses: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          key: true,
          color: true,
          sortOrder: true,
          isInitial: true,
          isFinal: true,
        },
      },
    },
  },
  members: { select: { userId: true } },
} satisfies Prisma.ProjectSelect;

export async function getProjectDetail(id: number, userId: number) {
  return prisma.project.findFirst({
    where: { id, ...(await visibleWhere(userId)) },
    select: projectDetailSelect,
  });
}

export function findProjectById(id: number) {
  return prisma.project.findUnique({
    where: { id },
    select: projectDetailSelect,
  });
}

export function findProjectOwner(id: number) {
  return prisma.project.findUnique({
    where: { id },
    select: { id: true, createdById: true },
  });
}

export function updateProject(
  id: number,
  data: UpdateProjectSchema,
  userId: number,
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.project.update({
        where: { id },
        data: {
          name: data.name,
          description: data.description,
          visibility: data.visibility,
          priority: data.priority,
          status: data.status,
          isUrgent: data.isUrgent,
          startDate: new Date(`${data.startDate}T00:00:00.000Z`),
          endDate: new Date(`${data.endDate}T00:00:00.000Z`),
          updatedBy: { connect: { id: userId } },
        },
        select: { id: true },
      }),
    audit,
  );
}

// Kiểm tra xem dự án này user có xem được kh
export async function findVisibleProject(projectId: number, userId: number) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, ...(await visibleWhere(userId)) },
    select: { id: true },
  });
  if (!project) {
    throw new AppError(404, "Không tìm thấy dự án");
  }
  return project;
}

export async function getProjectMembers(
  projectId: number,
  userId: number,
  keyword?: string,
  roleId?: number,
  page: number = 1,
  limit: number = 10,
) {
  await findVisibleProject(projectId, userId);

  const where: Prisma.UserWhereInput = {
    projectMembers: {
      some: {
        projectId,
        ...(roleId ? { projectRoleId: roleId } : {}),
      },
    },
    ...(keyword
      ? {
          OR: [
            { fullName: { contains: keyword } },
            { email: { contains: keyword } },
          ],
        }
      : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        fullName: true,
        email: true,
        profile: { select: { avatarKey: true } },
        projectMembers: {
          where: { projectId },
          orderBy: { projectRole: { sortOrder: "asc" } },
          select: {
            joinedAt: true,
            projectRole: {
              select: {
                id: true,
                key: true,
                name: true,
                description: true,
                sortOrder: true,
              },
            },
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    total,
    members: users.map((user) => ({
      userId: user.id,
      fullName: user.fullName,
      email: user.email,
      avatarKey: user.profile?.avatarKey ?? null,
      joinedAt: user.projectMembers.reduce(
        (earliest, row) => (row.joinedAt < earliest ? row.joinedAt : earliest),
        user.projectMembers[0].joinedAt,
      ),
      roles: user.projectMembers.map((row) => row.projectRole),
    })),
  };
}

const projectRoleSelect = {
  id: true,
  name: true,
  key: true,
  description: true,
  sortOrder: true,
} satisfies Prisma.ProjectRoleSelect;

export async function getProjectRoles(projectId: number) {
  return prisma.projectRole.findMany({
    where: { projectId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: projectRoleSelect,
  });
}

export async function getProjectMyRoles(projectId: number, userId: number) {
  const rows = await prisma.projectMember.findMany({
    where: { projectId, userId },
    orderBy: { projectRole: { sortOrder: "asc" } },
    select: { projectRole: { select: projectRoleSelect } },
  });
  return rows.map((row) => row.projectRole);
}

// Check PM ?
export async function canManageMembers(projectId: number, userId: number) {
  const manager = await prisma.projectMember.findFirst({
    where: {
      projectId,
      userId,
      projectRole: { key: "PROJECT_MANAGER" },
    },
    select: { id: true },
  });
  return Boolean(manager);
}

export async function getProjectRolesByIds(
  projectId: number,
  roleIds: number[],
) {
  return prisma.projectRole.findMany({
    where: { projectId, id: { in: roleIds } },
    select: projectRoleSelect,
  });
}

export async function getProjectManagerUserIds(projectId: number) {
  const rows = await prisma.projectMember.findMany({
    where: { projectId, projectRole: { key: "PROJECT_MANAGER" } },
    select: { userId: true },
  });
  return [...new Set(rows.map((row) => row.userId))];
}

export async function getUserForInvite(userId: number) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, status: true },
  });
}

export async function getProjectMember(
  projectId: number,
  memberUserId: number,
) {
  const user = await prisma.user.findFirst({
    where: {
      id: memberUserId,
      projectMembers: { some: { projectId } },
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      profile: { select: { avatarKey: true } },
      projectMembers: {
        where: { projectId },
        orderBy: { projectRole: { sortOrder: "asc" } },
        select: {
          joinedAt: true,
          projectRole: { select: projectRoleSelect },
        },
      },
    },
  });
  if (!user || user.projectMembers.length === 0) return null;

  return {
    userId: user.id,
    fullName: user.fullName,
    email: user.email,
    avatarKey: user.profile?.avatarKey ?? null,
    joinedAt: user.projectMembers.reduce(
      (earliest, row) => (row.joinedAt < earliest ? row.joinedAt : earliest),
      user.projectMembers[0].joinedAt,
    ),
    roles: user.projectMembers.map((row) => row.projectRole),
  };
}

export async function addProjectMember(
  projectId: number,
  userId: number,
  roleIds: number[],
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectMember.createMany({
        data: roleIds.map((projectRoleId) => ({
          projectId,
          userId,
          projectRoleId,
          joinedAt: new Date(),
        })),
      }),
    audit,
  );
}

export async function updateProjectMemberRoles(
  projectId: number,
  userId: number,
  roleIds: number[],
  joinedAt: Date,
  audit: AuditEventInput,
) {
  return withAudit(async (tx) => {
    await tx.projectMember.deleteMany({ where: { projectId, userId } });
    await tx.projectMember.createMany({
      data: roleIds.map((projectRoleId) => ({
        projectId,
        userId,
        projectRoleId,
        joinedAt,
      })),
    });
  }, audit);
}

export async function removeProjectMember(
  projectId: number,
  userId: number,
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectMember.deleteMany({
        where: { projectId, userId },
      }),
    audit,
  );
}

/** Tìm người có thể làm PM (tài khoản hoạt động, không phải Admin). */
export async function searchProjectManagerCandidates(keyword: string) {
  const users = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      role: { not: "ADMIN" },
      OR: [
        { fullName: { contains: keyword } },
        { email: { contains: keyword } },
      ],
    },
    orderBy: { fullName: "asc" },
    take: 10,
    select: {
      id: true,
      fullName: true,
      email: true,
      profile: { select: { avatarKey: true } },
    },
  });

  return users.map((user) => ({
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    avatarKey: user.profile?.avatarKey ?? null,
  }));
}

export async function searchMemberCandidates(
  projectId: number,
  keyword: string,
) {
  const users = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      OR: [
        { fullName: { contains: keyword } },
        { email: { contains: keyword } },
      ],
      projectMembers: { none: { projectId } },
    },
    orderBy: { fullName: "asc" },
    take: 10,
    select: {
      id: true,
      fullName: true,
      email: true,
      profile: { select: { avatarKey: true } },
    },
  });

  return users.map((user) => ({
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    avatarKey: user.profile?.avatarKey ?? null,
  }));
}

const projectWorkflowStatusSelect = {
  id: true,
  name: true,
  key: true,
  description: true,
  sortOrder: true,
  category: true,
  color: true,
  isInitial: true,
  isFinal: true,
} satisfies Prisma.WorkflowStatusSelect;

const projectApprovalRuleSelect = {
  id: true,
  approverType: true,
  projectRoleId: true,
  taskRole: true,
  minApprovals: true,
  onRejectStatusId: true,
} satisfies Prisma.ProjectApprovalRuleSelect;

const projectWorkflowTransitionSelect = {
  id: true,
  fromStatusId: true,
  toStatusId: true,
  name: true,
  isActive: true,
  approvalRules: {
    orderBy: { id: "asc" },
    select: projectApprovalRuleSelect,
  },
} satisfies Prisma.ProjectWorkflowTransitionSelect;

const projectWorkflowSummarySelect = {
  id: true,
  name: true,
  description: true,
  isDefault: true,
  isActive: true,
  transitionMode: true,
} satisfies Prisma.WorkflowSelect;

export function listProjectWorkflows(projectId: number) {
  return prisma.workflow.findMany({
    where: { projectId },
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
    select: {
      ...projectWorkflowSummarySelect,
      statuses: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: projectWorkflowStatusSelect,
      },
      transitions: {
        orderBy: { id: "asc" },
        select: projectWorkflowTransitionSelect,
      },
    },
  });
}

const projectTaskTypeSelect = {
  id: true,
  key: true,
  name: true,
  description: true,
  sortOrder: true,
  isActive: true,
  workflowId: true,
} satisfies Prisma.ProjectTaskTypeSelect;

export function listProjectTaskTypes(projectId: number) {
  return prisma.projectTaskType.findMany({
    where: { projectId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: projectTaskTypeSelect,
  });
}

export function findProjectWorkflow(projectId: number, workflowId: number) {
  return prisma.workflow.findFirst({
    where: { id: workflowId, projectId },
    select: projectWorkflowSummarySelect,
  });
}

export function countProjectWorkflows(projectId: number) {
  return prisma.workflow.count({ where: { projectId } });
}

export function countTaskTypesUsingWorkflow(workflowId: number) {
  return prisma.projectTaskType.count({ where: { workflowId } });
}

export function createProjectWorkflow(
  projectId: number,
  data: {
    name: string;
    description: string | null;
    isDefault: boolean;
    isActive: boolean;
    transitionMode: "FREE" | "STRICT";
  },
  audit: (created: { id: number }) => AuditEventInput,
) {
  return withAudit(async (tx) => {
    if (data.isDefault) {
      // Nếu isDefault = true, update các workflow khác thành false
      await tx.workflow.updateMany({
        where: { projectId },
        data: { isDefault: false },
      });
    }

    return tx.workflow.create({
      data: {
        projectId,
        name: data.name,
        description: data.description,
        isDefault: data.isDefault,
        isActive: data.isActive,
        transitionMode: data.transitionMode,
      },
      select: projectWorkflowSummarySelect,
    });
  }, audit);
}

export function updateProjectWorkflow(
  projectId: number,
  workflowId: number,
  data: {
    name?: string;
    description?: string | null;
    isDefault?: boolean;
    isActive?: boolean;
    transitionMode?: "FREE" | "STRICT";
  },
  audit: AuditEventInput,
) {
  return withAudit(async (tx) => {
    if (data.isDefault) {
      await tx.workflow.updateMany({
        where: { projectId, id: { not: workflowId } },
        data: { isDefault: false },
      });
    }

    return tx.workflow.update({
      where: { id: workflowId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.transitionMode !== undefined
          ? { transitionMode: data.transitionMode }
          : {}),
      },
      select: projectWorkflowSummarySelect,
    });
  }, audit);
}

export function deleteProjectWorkflow(
  workflowId: number,
  audit: AuditEventInput,
) {
  return withAudit(async (tx) => {
    const transitions = await tx.projectWorkflowTransition.findMany({
      where: { workflowId },
      select: { id: true },
    });
    const transitionIds = transitions.map((transition) => transition.id);

    if (transitionIds.length > 0) {
      await tx.projectApprovalRule.deleteMany({
        where: { transitionId: { in: transitionIds } },
      });
    }

    await tx.projectWorkflowTransition.deleteMany({ where: { workflowId } });
    await tx.workflowStatus.deleteMany({ where: { workflowId } });
    await tx.workflow.delete({ where: { id: workflowId } });
  }, audit);
}

export function findProjectWorkflowStatus(
  workflowId: number,
  statusId: number,
) {
  return prisma.workflowStatus.findFirst({
    where: { id: statusId, workflowId },
    select: projectWorkflowStatusSelect,
  });
}

export function findProjectWorkflowStatusByKey(
  workflowId: number,
  key: string,
) {
  return prisma.workflowStatus.findFirst({
    where: { workflowId, key },
    select: { id: true },
  });
}

export function findProjectWorkflowStatusByName(
  workflowId: number,
  name: string,
) {
  return prisma.workflowStatus.findFirst({
    where: { workflowId, name },
    select: { id: true },
  });
}

export function listProjectWorkflowStatusIds(workflowId: number) {
  return prisma.workflowStatus.findMany({
    where: { workflowId },
    select: { id: true },
  });
}

export function countStatusesInWorkflow(
  workflowId: number,
  statusIds: number[],
) {
  return prisma.workflowStatus.count({
    where: { workflowId, id: { in: statusIds } },
  });
}

export function createProjectWorkflowStatus(
  workflowId: number,
  data: {
    name: string;
    key: string;
    description: string | null;
    sortOrder: number;
    category: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
    color: string | null;
    isInitial: boolean;
    isFinal: boolean;
  },
  audit: (created: { id: number }) => AuditEventInput,
) {
  return withAudit(async (tx) => {
    if (data.isInitial) {
      await tx.workflowStatus.updateMany({
        where: { workflowId },
        data: { isInitial: false },
      });
    }

    return tx.workflowStatus.create({
      data: {
        workflowId,
        name: data.name,
        key: data.key,
        description: data.description,
        sortOrder: data.sortOrder,
        category: data.category,
        color: data.color,
        isInitial: data.isInitial,
        isFinal: data.isFinal,
      },
      select: projectWorkflowStatusSelect,
    });
  }, audit);
}

export function updateProjectWorkflowStatus(
  workflowId: number,
  statusId: number,
  data: {
    name?: string;
    description?: string | null;
    sortOrder?: number;
    category?: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
    color?: string | null;
    isInitial?: boolean;
    isFinal?: boolean;
  },
  audit: AuditEventInput,
) {
  return withAudit(async (tx) => {
    if (data.isInitial) {
      await tx.workflowStatus.updateMany({
        where: { workflowId, id: { not: statusId } },
        data: { isInitial: false },
      });
    }

    return tx.workflowStatus.update({
      where: { id: statusId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.color !== undefined ? { color: data.color } : {}),
        ...(data.isInitial !== undefined ? { isInitial: data.isInitial } : {}),
        ...(data.isFinal !== undefined ? { isFinal: data.isFinal } : {}),
      },
      select: projectWorkflowStatusSelect,
    });
  }, audit);
}

export function deleteProjectWorkflowStatus(
  statusId: number,
  audit: AuditEventInput,
) {
  return withAudit(async (tx) => {
    // Xóa các approval rule liên quan
    await tx.projectApprovalRule.deleteMany({
      where: {
        OR: [
          { onRejectStatusId: statusId },
          {
            transition: {
              OR: [{ fromStatusId: statusId }, { toStatusId: statusId }],
            },
          },
        ],
      },
    });
    // Xóa các transition liên quan
    await tx.projectWorkflowTransition.deleteMany({
      where: {
        OR: [{ fromStatusId: statusId }, { toStatusId: statusId }],
      },
    });

    await tx.workflowStatus.delete({ where: { id: statusId } });
  }, audit);
}

export function reorderProjectWorkflowStatuses(
  statusIds: number[],
  audit: AuditEventInput,
) {
  // statusIds = [3, 1, 2] gửi lên từ fe đã sort rồi, 3 có sortOrder = 0, 2 có sortOrder = 2
  // sortOrder = index trong mảng
  return withAudit(async (tx) => {
    for (const [sortOrder, id] of statusIds.entries()) {
      await tx.workflowStatus.update({
        where: { id },
        data: { sortOrder },
      });
    }
  }, audit);
}

export function findProjectWorkflowTransition(
  workflowId: number,
  transitionId: number,
) {
  return prisma.projectWorkflowTransition.findFirst({
    where: { id: transitionId, workflowId },
    select: projectWorkflowTransitionSelect,
  });
}

export function findProjectWorkflowTransitionByPair(
  workflowId: number,
  fromStatusId: number,
  toStatusId: number,
  excludeId?: number,
) {
  return prisma.projectWorkflowTransition.findFirst({
    where: {
      workflowId,
      fromStatusId,
      toStatusId,
      ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
}

export function createProjectWorkflowTransition(
  data: {
    workflowId: number;
    fromStatusId: number;
    toStatusId: number;
    name: string;
  },
  audit: (created: { id: number }) => AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectWorkflowTransition.create({
        data: {
          workflowId: data.workflowId,
          fromStatusId: data.fromStatusId,
          toStatusId: data.toStatusId,
          name: data.name,
          isActive: true,
        },
        select: projectWorkflowTransitionSelect,
      }),
    audit,
  );
}

export function updateProjectWorkflowTransition(
  transitionId: number,
  data: {
    fromStatusId?: number;
    toStatusId?: number;
    name?: string;
    isActive?: boolean;
  },
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectWorkflowTransition.update({
        where: { id: transitionId },
        data: {
          ...(data.fromStatusId !== undefined
            ? { fromStatusId: data.fromStatusId }
            : {}),
          ...(data.toStatusId !== undefined
            ? { toStatusId: data.toStatusId }
            : {}),
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
        select: projectWorkflowTransitionSelect,
      }),
    audit,
  );
}

export function deleteProjectWorkflowTransition(
  transitionId: number,
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectWorkflowTransition.delete({
        where: { id: transitionId },
      }),
    audit,
  );
}

export function findProjectApprovalRule(transitionId: number, ruleId: number) {
  return prisma.projectApprovalRule.findFirst({
    where: { id: ruleId, transitionId },
    select: projectApprovalRuleSelect,
  });
}

export function findDuplicateProjectApprovalRule(input: {
  transitionId: number;
  approverType: "PROJECT_ROLE" | "TASK_ROLE";
  projectRoleId: number | null;
  taskRole: "ASSIGNEE" | "REVIEWER" | "REPORTER" | null;
  excludeId?: number;
}) {
  return prisma.projectApprovalRule.findFirst({
    where: {
      transitionId: input.transitionId,
      approverType: input.approverType,
      ...(input.excludeId !== undefined
        ? { id: { not: input.excludeId } }
        : {}),
      ...(input.approverType === "PROJECT_ROLE"
        ? { projectRoleId: input.projectRoleId }
        : { taskRole: input.taskRole }),
    },
    select: { id: true },
  });
}

export function findProjectRoleInProject(projectId: number, roleId: number) {
  return prisma.projectRole.findFirst({
    where: { id: roleId, projectId },
    select: { id: true },
  });
}

export function createProjectApprovalRule(
  data: {
    transitionId: number;
    approverType: "PROJECT_ROLE" | "TASK_ROLE";
    projectRoleId: number | null;
    taskRole: "ASSIGNEE" | "REVIEWER" | "REPORTER" | null;
    minApprovals: number;
    onRejectStatusId: number;
  },
  audit: (created: { id: number }) => AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectApprovalRule.create({
        data,
        select: projectApprovalRuleSelect,
      }),
    audit,
  );
}

export function updateProjectApprovalRule(
  ruleId: number,
  data: {
    approverType: "PROJECT_ROLE" | "TASK_ROLE";
    projectRoleId: number | null;
    taskRole: "ASSIGNEE" | "REVIEWER" | "REPORTER" | null;
    minApprovals: number;
    onRejectStatusId: number;
  },
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectApprovalRule.update({
        where: { id: ruleId },
        data,
        select: projectApprovalRuleSelect,
      }),
    audit,
  );
}

export function deleteProjectApprovalRule(
  ruleId: number,
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) => tx.projectApprovalRule.delete({ where: { id: ruleId } }),
    audit,
  );
}

export function findProjectRole(projectId: number, roleId: number) {
  return prisma.projectRole.findFirst({
    where: { id: roleId, projectId },
    select: projectRoleSelect,
  });
}

export function findProjectRoleByKey(projectId: number, key: string) {
  return prisma.projectRole.findFirst({
    where: { projectId, key },
    select: projectRoleSelect,
  });
}

export function findProjectRoleByName(projectId: number, name: string) {
  return prisma.projectRole.findFirst({
    where: { projectId, name },
    select: projectRoleSelect,
  });
}

export function createProjectRole(
  data: {
    projectId: number;
    key: string;
    name: string;
    description: string | null;
    sortOrder: number;
  },
  audit: (created: { id: number }) => AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectRole.create({
        data,
        select: projectRoleSelect,
      }),
    audit,
  );
}

export function updateProjectRole(
  roleId: number,
  data: {
    name?: string;
    description?: string | null;
    sortOrder?: number;
  },
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectRole.update({
        where: { id: roleId },
        data,
        select: projectRoleSelect,
      }),
    audit,
  );
}

export function deleteProjectRole(roleId: number, audit: AuditEventInput) {
  return withAudit(
    (tx) => tx.projectRole.delete({ where: { id: roleId } }),
    audit,
  );
}

export function countMembersUsingRole(roleId: number) {
  return prisma.projectMember.count({ where: { projectRoleId: roleId } });
}

export function countApprovalRulesUsingRole(roleId: number) {
  return prisma.projectApprovalRule.count({ where: { projectRoleId: roleId } });
}

export function findProjectTaskType(projectId: number, taskTypeId: number) {
  return prisma.projectTaskType.findFirst({
    where: { id: taskTypeId, projectId },
    select: projectTaskTypeSelect,
  });
}

export function findProjectTaskTypeByKey(projectId: number, key: string) {
  return prisma.projectTaskType.findFirst({
    where: { projectId, key },
    select: projectTaskTypeSelect,
  });
}

export function findProjectTaskTypeByName(projectId: number, name: string) {
  return prisma.projectTaskType.findFirst({
    where: { projectId, name },
    select: projectTaskTypeSelect,
  });
}

export function createProjectTaskType(
  data: {
    projectId: number;
    workflowId: number | null;
    key: string;
    name: string;
    description: string | null;
    sortOrder: number;
    isActive: boolean;
  },
  audit: (created: { id: number }) => AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectTaskType.create({
        data,
        select: projectTaskTypeSelect,
      }),
    audit,
  );
}

export function updateProjectTaskType(
  taskTypeId: number,
  data: {
    name?: string;
    description?: string | null;
    sortOrder?: number;
    isActive?: boolean;
    workflowId?: number | null;
  },
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) =>
      tx.projectTaskType.update({
        where: { id: taskTypeId },
        data,
        select: projectTaskTypeSelect,
      }),
    audit,
  );
}

export function deleteProjectTaskType(
  taskTypeId: number,
  audit: AuditEventInput,
) {
  return withAudit(
    (tx) => tx.projectTaskType.delete({ where: { id: taskTypeId } }),
    audit,
  );
}

export function findDepartmentExists(departmentId: number) {
  return prisma.department.findUnique({
    where: { id: departmentId },
    select: { id: true },
  });
}

export function findProjectAccessInfo(projectId: number) {
  return prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, departmentId: true },
  });
}

/**
 * Chỉ định lại PM trong một transaction, dự án luôn còn ít nhất một PM:
 * thêm quyền PM cho người mới (vào dự án nếu chưa có) rồi gỡ quyền PM của các PM cũ.
 * PM cũ không còn vai trò nào thì chuyển sang `fallbackRoleId` để vẫn là thành viên.
 */
export async function reassignProjectManager(
  projectId: number,
  newManagerId: number,
  fallbackRoleId: number,
  audit: AuditEventInput,
) {
  return withAudit(async (tx) => {
    const managerRole = await tx.projectRole.findFirst({
      where: { projectId, key: "PROJECT_MANAGER" },
      select: { id: true },
    });
    if (!managerRole) {
      throw new AppError(500, "Dự án chưa có vai trò Quản trị dự án");
    }

    const previous = await tx.projectMember.findMany({
      where: { projectId, projectRoleId: managerRole.id },
      select: { userId: true },
    });
    const previousIds = [...new Set(previous.map((row) => row.userId))].filter(
      (id) => id !== newManagerId,
    );

    const existing = await tx.projectMember.findFirst({
      where: { projectId, userId: newManagerId },
      orderBy: { joinedAt: "asc" },
      select: { joinedAt: true },
    });
    await tx.projectMember.upsert({
      where: {
        projectId_userId_projectRoleId: {
          projectId,
          userId: newManagerId,
          projectRoleId: managerRole.id,
        },
      },
      update: {},
      create: {
        projectId,
        userId: newManagerId,
        projectRoleId: managerRole.id,
        joinedAt: existing?.joinedAt ?? new Date(),
      },
    });

    for (const userId of previousIds) {
      await tx.projectMember.deleteMany({
        where: { projectId, userId, projectRoleId: managerRole.id },
      });
      const remaining = await tx.projectMember.count({
        where: { projectId, userId },
      });
      if (remaining === 0) {
        await tx.projectMember.create({
          data: { projectId, userId, projectRoleId: fallbackRoleId },
        });
      }
    }

    // Bất biến: dự án luôn còn ít nhất một PM.
    const managers = await tx.projectMember.count({
      where: { projectId, projectRoleId: managerRole.id },
    });
    if (managers < 1) {
      throw new AppError(500, "Dự án phải còn ít nhất một Quản trị");
    }
  }, audit);
}

/** Vai trò thường dùng làm vai trò dự phòng cho PM cũ: vai trò đầu tiên không phải PM. */
export function findFallbackProjectRole(projectId: number) {
  return prisma.projectRole.findFirst({
    where: { projectId, key: { not: "PROJECT_MANAGER" } },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true },
  });
}
