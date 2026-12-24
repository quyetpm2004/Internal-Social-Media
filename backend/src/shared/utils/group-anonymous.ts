import { GroupMemberRole, GroupMemberStatus } from "@prisma/client";
import prisma from "@/shared/utils/prisma";

export const ANONYMOUS_MEMBER_NAME = "Thành viên ẩn danh";

export type GroupViewerContext = {
  viewerId: number;
  viewerRole: GroupMemberRole | null;
};

// kiểm tra xem tác giả có phải là ẩn danh không
export function shouldHideAnonymousAuthor(
  isAnonymous: boolean,
  authorUserId: number,
  viewer: GroupViewerContext,
): boolean {
  if (!isAnonymous) {
    return false;
  }

  if (authorUserId === viewer.viewerId) {
    return false;
  }

  if (
    viewer.viewerRole === GroupMemberRole.ADMIN ||
    viewer.viewerRole === GroupMemberRole.MODERATOR
  ) {
    return false;
  }

  return true;
}

// lấy thông tin người xem nhóm
export async function getGroupViewerContext(
  groupId: number,
  viewerId: number,
): Promise<GroupViewerContext> {
  const membership = await prisma.groupMember.findUnique({
    where: {
      groupId_userId: { groupId, userId: viewerId },
    },
    select: {
      memberRole: true,
      status: true,
    },
  });

  const viewerRole =
    membership?.status === GroupMemberStatus.ACTIVE
      ? membership.memberRole
      : null;

  return { viewerId, viewerRole };
}

// ẩn danh tác giả
type UserLike = {
  id: number;
  fullName: string;
  email?: string | null;
  profile?: { avatarKey?: string | null; avatarUrl?: string | null } | null;
};

// ẩn danh tác giả
export function maskUserForGroupDisplay<T extends UserLike>(
  user: T,
  hideIdentity: boolean,
): T & { isAnonymous: boolean } {
  if (!hideIdentity) {
    return { ...user, isAnonymous: false };
  }

  return {
    ...user,
    id: 0,
    fullName: ANONYMOUS_MEMBER_NAME,
    email: "",
    role: null,
    department: null,
    position: null,
    profile: user.profile
      ? { ...user.profile, avatarKey: null, avatarUrl: null }
      : null,
    isAnonymous: true,
  };
}

const getMemberRoles = async (
  pairs: Array<{ groupId: number; userId: number }>,
) => {
  const roles = new Map<
    string,
    { memberRole: GroupMemberRole; status: GroupMemberStatus }
  >();
  if (pairs.length === 0) return roles;

  const memberships = await prisma.groupMember.findMany({
    where: {
      OR: pairs.map(({ groupId, userId }) => ({ groupId, userId })),
    },
    select: { groupId: true, userId: true, memberRole: true, status: true },
  });

  for (const membership of memberships) {
    roles.set(`${membership.groupId}:${membership.userId}`, {
      memberRole: membership.memberRole,
      status: membership.status,
    });
  }

  return roles;
};

type MemberRoles = Awaited<ReturnType<typeof getMemberRoles>>;

const viewerContextFrom = (
  roles: MemberRoles,
  groupId: number,
  viewerId: number,
): GroupViewerContext => {
  const membership = roles.get(`${groupId}:${viewerId}`);
  return {
    viewerId,
    viewerRole:
      membership?.status === GroupMemberStatus.ACTIVE
        ? membership.memberRole
        : null,
  };
};

const authorRoleFrom = (roles: MemberRoles, groupId: number, userId: number) =>
  roles.get(`${groupId}:${userId}`)?.memberRole ?? null;

type MaskableItem = {
  userId: number;
  isAnonymous?: boolean;
  user: UserLike;
};

const applyMask = <T extends MaskableItem>(
  item: T,
  viewer: GroupViewerContext,
  authorRole: GroupMemberRole | null,
): T => {
  const hide = shouldHideAnonymousAuthor(
    item.isAnonymous ?? false,
    item.userId,
    viewer,
  );

  if (hide) {
    return {
      ...item,
      userId: 0,
      user: maskUserForGroupDisplay(item.user, true),
      role: null,
    };
  }

  return {
    ...item,
    user: maskUserForGroupDisplay(item.user, false),
    role: authorRole,
  };
};

// ẩn danh tác giả bài viết
export async function maskGroupPostAuthors<T extends MaskableItem>(
  groupId: number,
  viewerId: number,
  items: T[],
): Promise<T[]> {
  if (items.length === 0) {
    return items;
  }

  const authorIds = [...new Set(items.map((item) => item.userId))];
  const roles = await getMemberRoles(
    [...new Set([viewerId, ...authorIds])].map((userId) => ({
      groupId,
      userId,
    })),
  );
  const viewer = viewerContextFrom(roles, groupId, viewerId);

  return items.map((item) =>
    applyMask(item, viewer, authorRoleFrom(roles, groupId, item.userId)),
  );
}

// ẩn danh tác giả cho danh sách bài thuộc nhiều nhóm
export async function maskPostAuthorsAcrossGroups<
  T extends MaskableItem & { groupId: number | null },
>(viewerId: number, items: T[]): Promise<T[]> {
  const groupItems = items.filter((item) => item.groupId !== null);
  if (groupItems.length === 0) {
    return items;
  }

  const groupIds = [...new Set(groupItems.map((item) => item.groupId!))];
  const pairs = new Map<string, { groupId: number; userId: number }>();
  for (const groupId of groupIds) {
    pairs.set(`${groupId}:${viewerId}`, { groupId, userId: viewerId });
  }
  for (const item of groupItems) {
    pairs.set(`${item.groupId}:${item.userId}`, {
      groupId: item.groupId!,
      userId: item.userId,
    });
  }

  const roles = await getMemberRoles([...pairs.values()]);

  return items.map((item) => {
    if (item.groupId === null) return item;

    return applyMask(
      item,
      viewerContextFrom(roles, item.groupId, viewerId),
      authorRoleFrom(roles, item.groupId, item.userId),
    );
  });
}

// ẩn danh tác giả bình luận
export async function maskGroupCommentAuthors<T extends MaskableItem>(groupId: number, viewerId: number, items: T[]): Promise<T[]> {
  return maskGroupPostAuthors(groupId, viewerId, items);
}

// kiểm tra xem nhóm có cho phép đăng hoặc bình luận ẩn danh không
export async function assertGroupAllowsAnonymousContent(
  groupId: number,
  isAnonymous: boolean,
) {
  if (!isAnonymous) {
    return;
  }

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { allowAnonymousJoin: true },
  });

  if (!group?.allowAnonymousJoin) {
    throw new Error("Nhóm này không cho phép đăng hoặc bình luận ẩn danh");
  }
}
