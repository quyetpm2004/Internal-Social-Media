import {
  GroupStatus,
  PostStatus,
  PostVisibility,
} from "@prisma/client";
import { runInBackground } from "@/shared/utils/background-task";
import { AppError } from "@/shared/errors/app-error";
import { getFileUrl } from "@/modules/file/file.service";
import { assertGroupAllowsAnonymousContent } from "@/shared/utils/group-anonymous";
import {
  notifyPostApproved,
  notifyPostRejected,
} from "@/modules/notification/notification.service";
import * as groupRepo from "@/modules/group/group.repository";
import { getPostById } from "@/modules/post/post.service";
import { assertCanViewPost } from "@/shared/utils/post-access";
import {
  checkCanManageMember,
  checkCanPostInGroup,
  checkGroupExists,
} from "@/modules/group/services/group-access.service";

export const createGroupPost = async (
  groupId: number,
  userId: number,
  data: any,
) => {
  const { content, isAnonymous: wantsAnonymous } = data;

  if (!content) {
    throw new AppError(400, "Nội dung bài viết không được để trống");
  }

  const { group } = await checkCanPostInGroup(groupId, userId);

  if (group.status !== GroupStatus.ACTIVE) {
    throw new AppError(400, "Nhóm không hoạt động");
  }

  const isAnonymous = wantsAnonymous === true;
  await assertGroupAllowsAnonymousContent(groupId, isAnonymous);

  const postStatus = group.postApprovalRequired
    ? PostStatus.PENDING_REVIEW
    : PostStatus.ACTIVE;

  const post = await groupRepo.insertGroupPost({
    userId,
    groupId,
    content,
    visibility: PostVisibility.GROUP,
    status: postStatus,
    isAnonymous,
  });

  return post;
};

export const getGroupPosts = async (groupId: number) => {
  await checkGroupExists(groupId);

  const posts = await groupRepo.listGroupPosts(groupId);

  return posts;
};

export const getGroupPostDetail = async (
  groupId: number,
  postId: number,
  userId: number,
) => {
  const existingGroup = await checkGroupExists(groupId);
  if (existingGroup.status !== GroupStatus.ACTIVE) {
    throw new AppError(400, "Nhóm không hoạt động");
  }

  const accessiblePost = await assertCanViewPost(postId, userId);

  if (accessiblePost.groupId !== groupId) {
    throw new AppError(404, "Post không tồn tại");
  }

  return getPostById(postId, userId);
};

const mapPendingPostForReview = async (post: {
  id: number;
  content: string;
  createdAt: Date;
  user: {
    id: number;
    fullName: string;
    email: string;
    profile: { avatarKey: string | null } | null;
  };
  _count: { attachments: number };
}) => ({
  id: post.id,
  content: post.content,
  createdAt: post.createdAt,
  attachmentCount: post._count.attachments,
  author: {
    id: post.user.id,
    fullName: post.user.fullName,
    email: post.user.email,
    avatarUrl: post.user.profile?.avatarKey
      ? await getFileUrl(post.user.profile.avatarKey, 24 * 60 * 60)
      : null,
  },
});

export const getPendingGroupPosts = async (
  groupId: number,
  currentUserId: number,
  page: number = 1,
  limit: number = 10,
) => {
  const group = await checkGroupExists(groupId);
  await checkCanManageMember(groupId, currentUserId);

  if (!group.postApprovalRequired) {
    throw new AppError(400, "Nhóm này không bật phê duyệt bài viết");
  }

  const where = {
    groupId,
    status: PostStatus.PENDING_REVIEW,
    visibility: PostVisibility.GROUP,
  };

  const [posts, total] = await Promise.all([
    groupRepo.listPendingPosts(where, (page - 1) * limit, limit),
    groupRepo.countPosts(where),
  ]);

  return {
    posts: await Promise.all(posts.map(mapPendingPostForReview)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const approveGroupPost = async (
  groupId: number,
  postId: number,
  currentUserId: number,
) => {
  const group = await checkGroupExists(groupId);
  await checkCanManageMember(groupId, currentUserId);

  if (!group.postApprovalRequired) {
    throw new AppError(400, "Nhóm này không bật phê duyệt bài viết");
  }

  const post = await groupRepo.findPendingPost(groupId, postId);

  if (!post) {
    throw new AppError(404, "Không tìm thấy bài viết chờ duyệt");
  }

  const updated = await groupRepo.approvePost(postId);

  runInBackground("notifyPostApproved", () =>
    notifyPostApproved(postId, groupId, currentUserId),
  );
  return updated;
};

export const rejectGroupPost = async (
  groupId: number,
  postId: number,
  currentUserId: number,
) => {
  const group = await checkGroupExists(groupId);
  await checkCanManageMember(groupId, currentUserId);

  if (!group.postApprovalRequired) {
    throw new AppError(400, "Nhóm này không bật phê duyệt bài viết");
  }

  const post = await groupRepo.findPendingPost(groupId, postId);

  if (!post) {
    throw new AppError(404, "Không tìm thấy bài viết chờ duyệt");
  }

  const updated = await groupRepo.rejectPost(postId);

  runInBackground("notifyPostRejected", () =>
    notifyPostRejected(postId, groupId, currentUserId),
  );
  return updated;
};
