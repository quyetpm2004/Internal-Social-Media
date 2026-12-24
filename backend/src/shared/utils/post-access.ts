import {
  GroupMemberRole,
  GroupMemberStatus,
  GroupStatus,
  GroupType,
  PostStatus,
} from "@prisma/client";
import prisma from "@/shared/utils/prisma";
import { AppError } from "@/shared/errors/app-error";

export type AccessiblePost = {
  id: number;
  userId: number;
  status: PostStatus;
  groupId: number | null;
};

type GroupAccessInfo = {
  status: GroupStatus;
  groupType: GroupType;
};

const findActiveMembership = async (groupId: number, userId: number) => {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { memberRole: true, status: true },
  });

  return membership?.status === GroupMemberStatus.ACTIVE ? membership : null;
};

const findPostForAccess = (postId: number) =>
  prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      userId: true,
      status: true,
      groupId: true,
      group: { select: { status: true, groupType: true } },
    },
  });

const assertGroupVisible = async (
  groupId: number,
  group: GroupAccessInfo,
  userId: number,
) => {
  if (group.status !== GroupStatus.ACTIVE) {
    throw new AppError(400, "Nhóm không hoạt động");
  }

  if (group.groupType !== GroupType.PRIVATE) {
    return;
  }

  const membership = await findActiveMembership(groupId, userId);
  if (!membership) {
    throw new AppError(403, "Bạn không có quyền xem nội dung nhóm này");
  }
};

const toAccessiblePost = (post: AccessiblePost): AccessiblePost => ({
  id: post.id,
  userId: post.userId,
  status: post.status,
  groupId: post.groupId,
});

export const assertCanViewGroupContent = async (
  groupId: number,
  userId: number,
) => {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { status: true, groupType: true },
  });

  if (!group) {
    throw new AppError(404, "Không tìm thấy nhóm");
  }

  await assertGroupVisible(groupId, group, userId);
};

export const assertCanViewPost = async (
  postId: number,
  userId: number,
): Promise<AccessiblePost> => {
  const post = await findPostForAccess(postId);

  if (!post || post.status === PostStatus.DELETED) {
    throw new AppError(404, "Bài viết không tồn tại");
  }

  if (post.groupId === null || !post.group) {
    if (post.status !== PostStatus.ACTIVE && post.userId !== userId) {
      throw new AppError(404, "Bài viết không tồn tại");
    }
    return toAccessiblePost(post);
  }

  if (post.status === PostStatus.ACTIVE) {
    await assertGroupVisible(post.groupId, post.group, userId);
    return toAccessiblePost(post);
  }

  if (post.userId === userId) {
    return toAccessiblePost(post);
  }

  const membership = await findActiveMembership(post.groupId, userId);
  const canReview =
    membership?.memberRole === GroupMemberRole.ADMIN ||
    membership?.memberRole === GroupMemberRole.MODERATOR;

  if (!canReview) {
    throw new AppError(404, "Bài viết không tồn tại");
  }

  return toAccessiblePost(post);
};

export const assertCanInteractWithPost = async (
  postId: number,
  userId: number,
): Promise<AccessiblePost> => {
  const post = await findPostForAccess(postId);

  if (!post) {
    throw new AppError(404, "Bài viết không tồn tại");
  }

  if (post.status !== PostStatus.ACTIVE) {
    throw new AppError(400, "Bài viết không khả dụng để tương tác");
  }

  if (post.groupId === null || !post.group) {
    return toAccessiblePost(post);
  }

  if (post.group.status !== GroupStatus.ACTIVE) {
    throw new AppError(400, "Nhóm không hoạt động");
  }

  const membership = await findActiveMembership(post.groupId, userId);
  if (!membership) {
    throw new AppError(403, "Bạn phải là thành viên nhóm để tương tác");
  }

  return toAccessiblePost(post);
};
