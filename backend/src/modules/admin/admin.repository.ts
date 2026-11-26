import {
  CommentStatus,
  GroupStatus,
  PostStatus,
  PostVisibility,
  Prisma,
  Role,
  Status,
} from "@prisma/client";
import { getPositionIdByKey } from "@/modules/position/position.repository";
import prisma from "@/shared/utils/prisma";
import {
  AUDIT_ACTIONS,
  recordEvent,
  type AuditEventInput,
} from "@/shared/audit";

type AdminAudit = Omit<AuditEventInput, "actorId"> & { actorId: number };

export const recentPostSelect = {
  id: true,
  content: true,
  status: true,
  visibility: true,
  isPinned: true,
  isAnonymous: true,
  createdAt: true,
  user: { select: { id: true, fullName: true, email: true } },
  group: { select: { id: true, groupName: true } },
  _count: { select: { comments: true, reactions: true } },
} as const;

export const recentUserSelect = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  status: true,
  createdAt: true,
  department: { select: { id: true, name: true } },
  position: { select: { id: true, name: true } },
} as const;

export const adminCommentSelect = {
  id: true,
  content: true,
  status: true,
  isAnonymous: true,
  isPinned: true,
  createdAt: true,
  parentCommentId: true,
  user: { select: { id: true, fullName: true, email: true } },
  post: {
    select: {
      id: true,
      content: true,
      group: { select: { id: true, groupName: true } },
    },
  },
  _count: { select: { replies: true, reactions: true } },
} as const;

const adminUserSelect = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  status: true,
  createdAt: true,
  department: { select: { id: true, name: true } },
  position: { select: { id: true, name: true } },
} as const;

const adminUserUpdateSelect = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  status: true,
} as const;

const adminGroupListSelect = {
  id: true,
  groupName: true,
  description: true,
  groupType: true,
  status: true,
  createdAt: true,
  creator: { select: { id: true, fullName: true, email: true } },
  department: { select: { id: true, name: true } },
  _count: { select: { members: true, posts: true } },
} as const;

const adminGroupMemberSelect = {
  id: true,
  memberRole: true,
  joinedAt: true,
  status: true,
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
} as const;

// ─── Dashboard ───────────────────────────────────────────────────────────────

export const countUsers = (where?: Prisma.UserWhereInput) =>
  prisma.user.count({ where });

export const countPosts = (where?: Prisma.PostWhereInput) =>
  prisma.post.count({ where });

export const countGroups = (where?: Prisma.GroupWhereInput) =>
  prisma.group.count({ where });

export const countComments = (where?: Prisma.CommentWhereInput) =>
  prisma.comment.count({ where });

export const findRecentPosts = (take: number) =>
  prisma.post.findMany({
    where: { status: { not: PostStatus.DELETED } },
    take,
    orderBy: { createdAt: "desc" },
    select: recentPostSelect,
  });

export const findRecentUsers = (take: number) =>
  prisma.user.findMany({
    take,
    orderBy: { createdAt: "desc" },
    select: recentUserSelect,
  });

export const findUserCreatedAtSince = (since: Date) =>
  prisma.user.findMany({
    where: { createdAt: { gte: since } },
    select: { createdAt: true },
  });

export const findPostCreatedAtSince = (since: Date) =>
  prisma.post.findMany({
    where: {
      createdAt: { gte: since },
      status: { not: PostStatus.DELETED },
    },
    select: { createdAt: true },
  });

export const findCommentCreatedAtSince = (since: Date) =>
  prisma.comment.findMany({
    where: { createdAt: { gte: since } },
    select: { createdAt: true },
  });

export const countPublicPosts = () =>
  prisma.post.count({
    where: {
      status: { not: PostStatus.DELETED },
      OR: [{ groupId: null }, { visibility: PostVisibility.PUBLIC }],
    },
  });

export const countGroupVisibilityPosts = () =>
  prisma.post.count({
    where: {
      status: { not: PostStatus.DELETED },
      groupId: { not: null },
      visibility: PostVisibility.GROUP,
    },
  });

export const findTopGroupsByPostCount = (take: number) =>
  prisma.group.findMany({
    where: { status: { not: GroupStatus.ARCHIVED } },
    take,
    orderBy: { posts: { _count: "desc" } },
    select: {
      id: true,
      groupName: true,
      _count: { select: { posts: true } },
    },
  });

// ─── Users ───────────────────────────────────────────────────────────────────

export const findUsers = (
  where: Prisma.UserWhereInput,
  skip: number,
  take: number,
) =>
  prisma.user.findMany({
    where,
    skip,
    take,
    orderBy: { createdAt: "desc" },
    select: adminUserSelect,
  });

export const findUserById = (userId: number) =>
  prisma.user.findUnique({ where: { id: userId } });

// Đổi status/role thu hồi phiên: tăng tokenVersion (vô hiệu access token) và xóa refresh token.
export const updateUserStatus = (
  userId: number,
  status: Status,
  audit: { actorId: number; fromStatus: Status },
) =>
  prisma.$transaction(async (tx) => {
    const data: Prisma.UserUncheckedUpdateInput = {
      status,
      tokenVersion: { increment: 1 },
    };
    let demotedFromManager = false;

    // Khóa Manager: gỡ managerId (phòng chờ bổ nhiệm) và hạ về nhân viên,
    // để không còn Manager không quản lý phòng nào khi mở khóa lại.
    if (status === Status.INACTIVE) {
      const current = await tx.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });
      if (current?.role === Role.MANAGER) {
        await tx.department.updateMany({
          where: { managerId: userId },
          data: { managerId: null },
        });
        data.role = Role.EMPLOYEE;
        data.positionId = await getPositionIdByKey("STAFF", tx);
        demotedFromManager = true;
      }
    }

    const user = await tx.user.update({
      where: { id: userId },
      data,
      select: adminUserUpdateSelect,
    });
    await tx.refreshToken.deleteMany({ where: { userId } });
    await recordEvent(tx, {
      action: AUDIT_ACTIONS.ADMIN_USER_STATUS_CHANGED,
      actorId: audit.actorId,
      entityType: "user",
      entityId: userId,
      data: {
        targetName: user.fullName,
        targetEmail: user.email,
        from: audit.fromStatus,
        to: status,
        demotedFromManager,
      },
    });
    return user;
  });

/**
 * Admin chỉ chuyển giữa EMPLOYEE và DIRECTOR, kèm đổi chức danh theo role:
 * - DIRECTOR: chức danh Giám đốc, không thuộc phòng ban nào.
 * - EMPLOYEE: chức danh nhân viên.
 */
export const updateUserRole = (
  userId: number,
  role: "EMPLOYEE" | "DIRECTOR",
  audit: { actorId: number; fromRole: Role },
) =>
  prisma.$transaction(async (tx) => {
    const data: Prisma.UserUncheckedUpdateInput =
      role === Role.DIRECTOR
        ? {
            role,
            departmentId: null,
            positionId: await getPositionIdByKey("DIRECTOR", tx),
          }
        : { role, positionId: await getPositionIdByKey("STAFF", tx) };

    const user = await tx.user.update({
      where: { id: userId },
      data: { ...data, tokenVersion: { increment: 1 } },
      select: adminUserUpdateSelect,
    });
    await tx.refreshToken.deleteMany({ where: { userId } });
    await recordEvent(tx, {
      action: AUDIT_ACTIONS.ADMIN_USER_ROLE_CHANGED,
      actorId: audit.actorId,
      entityType: "user",
      entityId: userId,
      data: {
        targetName: user.fullName,
        targetEmail: user.email,
        from: audit.fromRole,
        to: role,
      },
    });
    return user;
  });

// ─── Posts ───────────────────────────────────────────────────────────────────

export const findPosts = (
  where: Prisma.PostWhereInput,
  skip: number,
  take: number,
) =>
  prisma.post.findMany({
    where,
    skip,
    take,
    orderBy: { createdAt: "desc" },
    select: recentPostSelect,
  });

export const findPostById = (postId: number) =>
  prisma.post.findUnique({ where: { id: postId } });

export const findPostForReview = (postId: number) =>
  prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      status: true,
      groupId: true,
      userId: true,
    },
  });

export const findPostDetail = (postId: number) =>
  prisma.post.findUnique({
    where: { id: postId },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          profile: { select: { avatarKey: true } },
        },
      },
      group: { select: { id: true, groupName: true } },
      attachments: true,
      _count: { select: { comments: true, reactions: true } },
    },
  });

export const updatePostStatus = (
  postId: number,
  status: PostStatus,
  audit: AdminAudit,
) =>
  prisma.$transaction(async (tx) => {
    const post = await tx.post.update({
      where: { id: postId },
      data: { status },
    });
    await recordEvent(tx, audit);
    return post;
  });

export const updatePostStatusWithSelect = (
  postId: number,
  status: PostStatus,
  audit: AdminAudit,
) =>
  prisma.$transaction(async (tx) => {
    const post = await tx.post.update({
      where: { id: postId },
      data: { status },
      select: recentPostSelect,
    });
    await recordEvent(tx, audit);
    return post;
  });

// ─── Comments ────────────────────────────────────────────────────────────────

export const findComments = (
  where: Prisma.CommentWhereInput,
  skip: number,
  take: number,
) =>
  prisma.comment.findMany({
    where,
    skip,
    take,
    orderBy: { createdAt: "desc" },
    select: adminCommentSelect,
  });

export const findCommentById = (commentId: number) =>
  prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, status: true, postId: true, userId: true },
  });

export const updateCommentStatus = (
  commentId: number,
  status: CommentStatus,
  audit: AdminAudit,
) =>
  prisma.$transaction(async (tx) => {
    const comment = await tx.comment.update({
      where: { id: commentId },
      data: { status },
      select: adminCommentSelect,
    });
    await recordEvent(tx, audit);
    return comment;
  });

// ─── Groups ──────────────────────────────────────────────────────────────────

export const findGroups = (
  where: Prisma.GroupWhereInput,
  skip: number,
  take: number,
) =>
  prisma.group.findMany({
    where,
    skip,
    take,
    orderBy: { createdAt: "desc" },
    select: adminGroupListSelect,
  });

export const findGroupById = (groupId: number) =>
  prisma.group.findUnique({ where: { id: groupId } });

export const findGroupDetail = (groupId: number) =>
  prisma.group.findUnique({
    where: { id: groupId },
    include: {
      creator: { select: { id: true, fullName: true, email: true } },
      department: { select: { id: true, name: true } },
      _count: { select: { members: true, posts: true } },
    },
  });

export const updateGroupStatus = (
  groupId: number,
  status: GroupStatus,
  audit: AdminAudit,
) =>
  prisma.$transaction(async (tx) => {
    const group = await tx.group.update({
      where: { id: groupId },
      data: { status },
    });
    await recordEvent(tx, audit);
    return group;
  });

export const findGroupMembers = (groupId: number, skip: number, take: number) =>
  prisma.groupMember.findMany({
    where: { groupId },
    skip,
    take,
    orderBy: { joinedAt: "asc" },
    select: adminGroupMemberSelect,
  });

export const countGroupMembers = (groupId: number) =>
  prisma.groupMember.count({ where: { groupId } });
