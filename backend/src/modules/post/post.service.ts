import {
  EventAttendanceStatus,
  GroupMemberRole,
  GroupMemberStatus,
  GroupPermission,
  GroupStatus,
  PostStatus,
  PostVisibility,
  Prisma,
  ReactionType,
} from "@prisma/client";
import { PostContentFormat } from "@/shared/constants/post-content-format";
import type { PostContentFormat as PostContentFormatType } from "@/shared/constants/post-content-format";

import { AppError } from "@/shared/errors/app-error";
import { getFileUrl } from "@/modules/file/file.service";
import { processPostContent } from "@/shared/utils/sanitize-html";
import {
  assertGroupAllowsAnonymousContent,
  maskGroupPostAuthors,
  maskPostAuthorsAcrossGroups,
} from "@/shared/utils/group-anonymous";
import { runInBackground } from "@/shared/utils/background-task";
import { retryOnReactionConflict } from "@/shared/utils/reaction-conflict";
import {
  buildKeysetWhere,
  decodeCursor,
  sliceWithCursor,
  timeIdCursorSchema,
} from "@/shared/utils/cursor";
import { z } from "zod";
import {
  notifyPostMentions,
  notifyPostPinned,
  notifyPostReaction,
} from "@/modules/notification/notification.service";
import {
  assertMentionedUsersExist,
  assertMentionedUsersInGroup,
  resolveMentionTargets,
  syncPostMentions,
} from "@/shared/utils/mentions";
import type { PollInput } from "@/modules/poll/poll.schema";
import {
  attachPollSummaryToPosts,
  createPollInTransaction,
  updatePollForPost,
} from "@/modules/poll/poll.service";
import type { PollUpdateInput } from "@/modules/poll/poll.schema";
import * as postRepo from "@/modules/post/post.repository";
import { can } from "@/shared/permissions";
import {
  assertCanInteractWithPost,
  assertCanViewGroupContent,
  assertCanViewPost,
} from "@/shared/utils/post-access";
import { withAuthorAvatarUrl } from "@/shared/utils/post-author";

type EventInput = {
  title: string;
  description?: string;
  startAt: Date;
  endAt?: Date;
  location?: string;
};

type EventForSummary = {
  id: number;
  title: string;
  description: string | null;
  startAt: Date;
  endAt: Date | null;
  location: string | null;
};

const attachEventSummaryToPosts = async <
  T extends { event?: EventForSummary | null } & Record<string, unknown>,
>(
  posts: T[],
  userId: number,
) => {
  const eventIds = posts
    .map((post) => post.event?.id)
    .filter((id): id is number => typeof id === "number");

  const [counts, responses] = eventIds.length
    ? await Promise.all([
        postRepo.getEventAttendanceCounts(eventIds),
        postRepo.getViewerEventResponses(eventIds, userId),
      ])
    : [[], []];

  const countOf = (eventId: number, status: EventAttendanceStatus) =>
    counts.find((row) => row.eventId === eventId && row.status === status)
      ?._count._all ?? 0;

  return posts.map((post) => {
    if (!post.event) return { ...post, event: null };

    const event = post.event;
    return {
      ...post,
      event: {
        ...event,
        startAt: event.startAt.toISOString(),
        endAt: event.endAt ? event.endAt.toISOString() : null,
        attendeeSummary: {
          going: countOf(event.id, EventAttendanceStatus.GOING),
          maybe: countOf(event.id, EventAttendanceStatus.MAYBE),
          declined: countOf(event.id, EventAttendanceStatus.DECLINED),
        },
        myResponse:
          responses.find((response) => response.eventId === event.id)
            ?.status ?? null,
      },
    };
  });
};

const defaultReactionSummary = (): Record<ReactionType, number> => ({
  LIKE: 0,
  LOVE: 0,
  HAHA: 0,
  WOW: 0,
  SAD: 0,
  ANGRY: 0,
});

const attachReactionSummariesToPosts = async <T extends { id: number }>(
  posts: T[],
): Promise<Array<T & { reactionSummary: Record<ReactionType, number> }>> => {
  if (posts.length === 0) return [];

  const postIds = posts.map((post) => post.id);
  const rows = await postRepo.getReactionSummaryForPosts(postIds);

  const summaryByPostId: Record<number, Partial<Record<ReactionType, number>>> =
    {};

  for (const row of rows) {
    if (!row.postId) continue;
    if (!summaryByPostId[row.postId]) {
      summaryByPostId[row.postId] = {};
    }
    summaryByPostId[row.postId]![row.reactionType] = row._count.reactionType;
  }

  return posts.map((post) => ({
    ...post,
    reactionSummary: {
      ...defaultReactionSummary(),
      ...(summaryByPostId[post.id] ?? {}),
    },
  }));
};

const attachPostEnhancements = async <
  T extends {
    poll?: unknown;
    event?: EventForSummary | null;
    savedBy?: Array<{ id: number }>;
  } & Record<string, unknown>,
>(
  posts: T[],
  userId: number,
) => {
  const withPoll = await attachPollSummaryToPosts(posts as any, userId);
  const withEvent = (await attachEventSummaryToPosts(
    withPoll as any,
    userId,
  )) as Array<
    Record<string, any> & { id: number; savedBy?: Array<{ id: number }> }
  >;
  const withReactions = await attachReactionSummariesToPosts(withEvent);
  const withAuthors = await Promise.all(
    withReactions.map(async (post) => ({
      ...post,
      user: post.user ? await withAuthorAvatarUrl(post.user) : post.user,
    })),
  );
  return withAuthors.map((post) => ({
    ...post,
    isSaved: (post.savedBy?.length ?? 0) > 0,
  }));
};

const attachUrlsToPostAttachments = async <
  T extends { attachments: Array<{ fileKey: string } & Record<string, any>> },
>(
  posts: T[],
) =>
  Promise.all(
    posts.map(async (post) => {
      const attachmentsWithUrl = await Promise.all(
        post.attachments.map(async (attachment) => {
          const url = await getFileUrl(attachment.fileKey, 7 * 24 * 60 * 60);
          return { ...attachment, fileUrl: url };
        }),
      );
      return { ...post, attachments: attachmentsWithUrl };
    }),
  );

type GetPostListParams = {
  cursor?: string;
  limit?: number;
  sort?: "latest" | "trending";
  groupId?: number;
};

const TRENDING_CANDIDATE_LIMIT = 300;

const trendingCursorSchema = z.object({
  t: z.number().int().positive(),
  s: z.number().nonnegative(),
  i: z.number().int().positive(),
});

const trendingScore = (
  reactions: number,
  comments: number,
  createdAt: Date,
  referenceTime: number,
) => {
  const ageHours = Math.max(0, referenceTime - createdAt.getTime()) / 3_600_000;
  return (reactions + comments * 2 + 1) / Math.pow(ageHours + 2, 1.5);
};

const getTrendingPage = async (
  where: Prisma.PostWhereInput,
  userId: number,
  limit: number,
  cursor?: string,
) => {
  const decoded = decodeCursor(cursor, trendingCursorSchema);
  const referenceTime = decoded?.t ?? Date.now();

  const candidates = await postRepo.getTrendingCandidates(
    {
      ...where,
      createdAt: { lte: new Date(referenceTime) },
    },
    TRENDING_CANDIDATE_LIMIT,
  );

  const ranked = candidates
    .map((post) => ({
      id: post.id,
      score: trendingScore(
        post._count.reactions,
        post._count.comments,
        post.createdAt,
        referenceTime,
      ),
    }))
    .sort((a, b) => b.score - a.score || b.id - a.id)
    .filter(
      (post) =>
        !decoded ||
        post.score < decoded.s ||
        (post.score === decoded.s && post.id < decoded.i),
    );

  const page = sliceWithCursor(ranked.slice(0, limit + 1), limit, (post) => ({
    t: referenceTime,
    s: post.score,
    i: post.id,
  }));

  const rows = await postRepo.getPostsByIds(
    page.items.map((post) => post.id),
    userId,
  );
  const rowById = new Map(rows.map((row) => [row.id, row]));

  return {
    posts: page.items
      .map((post) => rowById.get(post.id))
      .filter((row): row is (typeof rows)[number] => Boolean(row)),
    hasMore: page.hasMore,
    nextCursor: page.nextCursor,
  };
};

const getLatestPage = async (
  where: Prisma.PostWhereInput,
  userId: number,
  limit: number,
  cursor?: string,
) => {
  const decoded = decodeCursor(cursor, timeIdCursorSchema);
  const rows = await postRepo.getLatestPosts(
    decoded
      ? {
          AND: [
            where,
            buildKeysetWhere([
              { field: "createdAt", value: decoded.c, direction: "desc" },
              { field: "id", value: decoded.i, direction: "desc" },
            ]),
          ],
        }
      : where,
    userId,
    limit + 1,
  );

  const page = sliceWithCursor(rows, limit, (post) => ({
    c: post.createdAt.toISOString(),
    i: post.id,
  }));

  return {
    posts: page.items,
    hasMore: page.hasMore,
    nextCursor: page.nextCursor,
  };
};

export const getPostListService = async ({
  cursor,
  limit = 10,
  sort = "latest",
  groupId,
  userId,
}: GetPostListParams & { userId: number }) => {
  if (groupId) {
    await assertCanViewGroupContent(groupId, userId);
  }

  const where: Prisma.PostWhereInput = groupId
    ? { status: PostStatus.ACTIVE, groupId, visibility: "GROUP" }
    : { status: PostStatus.ACTIVE, groupId: null, visibility: "PUBLIC" };

  const isFirstPage = !cursor;
  const [pinnedPosts, page] = await Promise.all([
    isFirstPage ? postRepo.getPinnedPosts(where, userId) : Promise.resolve([]),
    sort === "trending"
      ? getTrendingPage(where, userId, limit, cursor)
      : getLatestPage(where, userId, limit, cursor),
  ]);

  const [postsWithUrls, pinnedWithUrls] = await Promise.all([
    attachUrlsToPostAttachments(page.posts),
    attachUrlsToPostAttachments(pinnedPosts),
  ]);

  const [maskedPosts, maskedPinned] = groupId
    ? await Promise.all([
        maskGroupPostAuthors(groupId, userId, postsWithUrls),
        maskGroupPostAuthors(groupId, userId, pinnedWithUrls),
      ])
    : [postsWithUrls, pinnedWithUrls];

  return {
    limit,
    sort,
    hasMore: page.hasMore,
    nextCursor: page.nextCursor,
    pinnedPosts: await attachPostEnhancements(maskedPinned, userId),
    posts: await attachPostEnhancements(maskedPosts, userId),
  };
};

type CreatePostParams = {
  userId: number;
  content: string;
  contentFormat?: PostContentFormatType;
  visibility?: PostVisibility;
  groupId?: number;
  attachmentIds?: number[];
  isAnonymous?: boolean;
  mentionedUserIds?: number[];
  mentionAll?: boolean;
  poll?: PollInput;
  event?: EventInput;
};

export const createPostService = async ({
  userId,
  content,
  contentFormat = PostContentFormat.HTML,
  visibility = "PUBLIC",
  groupId,
  attachmentIds = [],
  isAnonymous: wantsAnonymous = false,
  mentionedUserIds = [],
  mentionAll = false,
  poll,
  event,
}: CreatePostParams) => {
  const hasPoll = Boolean(poll);
  const hasEvent = Boolean(event);
  const trimmedContent = content.trim();
  let processed: { content: string; contentFormat: PostContentFormatType };

  if (!trimmedContent && hasPoll) {
    processed = {
      content: poll!.question,
      contentFormat: PostContentFormat.PLAIN,
    };
  } else if (!trimmedContent && hasEvent) {
    processed = {
      content: event!.title,
      contentFormat: PostContentFormat.PLAIN,
    };
  } else {
    processed = processPostContent(content, contentFormat);
  }
  let groupPostStatus: PostStatus = PostStatus.ACTIVE;
  const isAnonymous = wantsAnonymous === true;

  if (groupId) {
    const existingGroup = await postRepo.getGroupForCreatePost(groupId);

    if (!existingGroup) {
      throw new AppError(404, "GROUP_NOT_FOUND");
    }

    if (existingGroup.status !== GroupStatus.ACTIVE) {
      throw new AppError(400, "Nhóm không hoạt động");
    }

    const membership = await postRepo.getMembership(groupId, userId);

    if (!membership || membership.status !== GroupMemberStatus.ACTIVE) {
      throw new AppError(400, "Bạn phải là thành viên nhóm");
    }

    if (
      existingGroup.postPermission === GroupPermission.ADMIN_ONLY &&
      membership.memberRole !== GroupMemberRole.ADMIN
    ) {
      throw new AppError(
        400,
        "Chỉ quản trị viên mới có thể đăng bài trong nhóm này",
      );
    }

    await assertGroupAllowsAnonymousContent(groupId, isAnonymous);

    groupPostStatus = existingGroup.postApprovalRequired
      ? PostStatus.PENDING_REVIEW
      : PostStatus.ACTIVE;
  }

  if (attachmentIds.length > 0) {
    const attachments = await postRepo.getReadyAttachments(
      attachmentIds,
      userId,
    );

    if (attachments.length !== attachmentIds.length) {
      throw new AppError(400, "INVALID_ATTACHMENTS");
    }
  }

  const uniqueMentionedUserIds = await resolveMentionTargets({
    mentionAll,
    mentionedUserIds,
    actorId: userId,
    groupId: groupId || null,
  });
  await assertMentionedUsersExist(uniqueMentionedUserIds);
  if (groupId) {
    await assertMentionedUsersInGroup(groupId, uniqueMentionedUserIds);
  }

  const post = await postRepo.createPostWithRelations({
    data: {
      userId,
      groupId: groupId || null,
      content: processed.content,
      contentFormat: processed.contentFormat,
      visibility,
      status: groupId ? groupPostStatus : PostStatus.ACTIVE,
      isAnonymous: groupId ? isAnonymous : false,
    },
    attachmentIds,
    afterCreate: async (tx, newPostId) => {
      if (poll) {
        await createPollInTransaction(tx, {
          ...poll,
          postId: newPostId,
        });
      }

      if (event) {
        await tx.event.create({
          data: {
            postId: newPostId,
            title: event.title,
            description: event.description?.trim() || null,
            startAt: event.startAt,
            endAt: event.endAt ?? null,
            location: event.location?.trim() || null,
          },
        });
      }

      if (uniqueMentionedUserIds.length > 0) {
        await syncPostMentions(tx, newPostId, uniqueMentionedUserIds);
      }
    },
  });

  if (!post) {
    throw new AppError(500, "Không thể tạo bài viết");
  }

  if (post.status === PostStatus.ACTIVE && uniqueMentionedUserIds.length > 0) {
    runInBackground("notifyPostMentions", () =>
      notifyPostMentions(post.id, userId, uniqueMentionedUserIds),
    );
  }

  const [mappedPost] = await attachPostEnhancements([post], userId);
  return mappedPost;
};

type ReactPostParams = {
  userId: number;
  postId: number;
  reactionType: ReactionType;
};

const REACTION_MESSAGES = {
  CREATED: "Thả cảm xúc thành công",
  REMOVED: "Bỏ cảm xúc thành công",
  UPDATED: "Cập nhật cảm xúc thành công",
} as const;

export const reactPostService = async ({
  userId,
  postId,
  reactionType,
}: ReactPostParams) => {
  const existingUser = await postRepo.getUser(userId);

  if (!existingUser) {
    throw new AppError(404, "Người dùng không tồn tại");
  }

  await assertCanInteractWithPost(postId, userId);

  const outcome = await retryOnReactionConflict(async () => {
    const existingReaction = await postRepo.getUserPostReaction(userId, postId);

    if (!existingReaction) {
      return {
        action: "CREATED" as const,
        reaction: await postRepo.addReaction(userId, postId, reactionType),
      };
    }

    if (existingReaction.reactionType === reactionType) {
      await postRepo.removeReaction(userId, postId);
      return { action: "REMOVED" as const, reaction: null };
    }

    return {
      action: "UPDATED" as const,
      reaction: await postRepo.changeReaction(userId, postId, reactionType),
    };
  });

  const { reactionCount, reactionSummary } =
    await postRepo.getPostReactionStats(postId);

  if (outcome.action === "CREATED") {
    runInBackground("notifyPostReaction", () =>
      notifyPostReaction(postId, userId, reactionType),
    );
  }

  return {
    message: REACTION_MESSAGES[outcome.action],
    data: {
      action: outcome.action,
      currentReaction: outcome.reaction?.reactionType ?? null,
      reactionCount,
      reactionSummary,
      reaction: outcome.reaction,
    },
  };
};

export const updatePostService = async ({
  userId,
  postId,
  content = "",
  contentFormat = PostContentFormat.HTML,
  mentionedUserIds = [],
  mentionAll = false,
  poll,
  event,
}: {
  userId: number;
  postId: number;
  content?: string;
  contentFormat?: PostContentFormatType;
  mentionedUserIds?: number[];
  mentionAll?: boolean;
  poll?: PollUpdateInput;
  event?: EventInput;
}) => {
  const existingPost = await postRepo.getPostForEdit(postId);

  if (!existingPost) {
    throw new AppError(404, "Bài viết không tồn tại");
  }

  if (existingPost.status !== "ACTIVE") {
    throw new AppError(400, "Bài viết không khả dụng để chỉnh sửa");
  }

  if (existingPost.userId !== userId) {
    throw new AppError(403, "Bạn không có quyền sửa bài viết này");
  }

  if (poll && !existingPost.poll) {
    throw new AppError(400, "Bài viết không có bình chọn để cập nhật");
  }

  if (event && !existingPost.event) {
    throw new AppError(400, "Bài viết không có sự kiện để cập nhật");
  }

  const trimmedContent = content.trim();
  let processed: { content: string; contentFormat: PostContentFormatType };

  if (poll) {
    if (!trimmedContent) {
      processed = {
        content: poll.question,
        contentFormat: PostContentFormat.PLAIN,
      };
    } else {
      processed = processPostContent(content, contentFormat);
    }
  } else if (event) {
    if (!trimmedContent) {
      processed = {
        content: event.title,
        contentFormat: PostContentFormat.PLAIN,
      };
    } else {
      processed = processPostContent(content, contentFormat);
    }
  } else {
    if (!trimmedContent) {
      throw new AppError(400, "Nội dung bài viết không được để trống");
    }
    processed = processPostContent(content, contentFormat);
  }

  const uniqueMentionedUserIds = await resolveMentionTargets({
    mentionAll,
    mentionedUserIds,
    actorId: userId,
    groupId: existingPost.groupId,
  });
  await assertMentionedUsersExist(uniqueMentionedUserIds);
  if (existingPost.groupId) {
    await assertMentionedUsersInGroup(
      existingPost.groupId,
      uniqueMentionedUserIds,
    );
  }

  await postRepo.updatePostWithRelations({
    postId,
    content: processed.content,
    contentFormat: processed.contentFormat,
    afterUpdate: async (tx) => {
      if (poll && existingPost.poll) {
        await updatePollForPost(
          tx,
          existingPost.poll.id,
          poll,
          existingPost.poll.options,
        );
      }

      if (event && existingPost.event) {
        await tx.event.update({
          where: { id: existingPost.event.id },
          data: {
            title: event.title,
            description: event.description?.trim() || null,
            startAt: event.startAt,
            endAt: event.endAt ?? null,
            location: event.location?.trim() || null,
          },
        });
      }

      await syncPostMentions(tx, postId, uniqueMentionedUserIds);
    },
  });

  if (uniqueMentionedUserIds.length > 0) {
    runInBackground("notifyPostMentions", () =>
      notifyPostMentions(postId, userId, uniqueMentionedUserIds),
    );
  }

  return getPostById(postId, userId);
};

export const deletePostService = async (userId: number, postId: number) => {
  const existingPost = await postRepo.getPostBasic(postId);

  if (!existingPost) {
    throw new AppError(404, "Bài viết không tồn tại");
  }

  if (existingPost.status !== "ACTIVE") {
    throw new AppError(400, "Bài viết không khả dụng để xóa");
  }

  if (existingPost.userId !== userId) {
    throw new AppError(403, "Bạn không có quyền xóa bài viết này");
  }

  await postRepo.softDeletePost(postId);
  return true;
};

export const getPostById = async (postId: number, userId: number) => {
  await assertCanViewPost(postId, userId);

  const existingPost = await postRepo.getPostDetail(postId, userId);
  if (!existingPost) {
    throw new AppError(404, "Post không tồn tại");
  }

  const [postWithAttachments] = await attachUrlsToPostAttachments([
    existingPost,
  ]);

  if (existingPost.groupId) {
    const [maskedPost] = await maskGroupPostAuthors(
      existingPost.groupId,
      userId,
      [postWithAttachments],
    );

    const [mappedPost] = await attachPostEnhancements([maskedPost], userId);
    return mappedPost;
  }

  const [mappedPost] = await attachPostEnhancements(
    [postWithAttachments],
    userId,
  );
  return mappedPost;
};

type GetPostReactionsParams = {
  userId: number;
  postId: number;
  cursor?: string;
  limit?: number;
  reactionType?: ReactionType;
};

export const getPostReactionsService = async ({
  userId,
  postId,
  cursor,
  limit = 20,
  reactionType,
}: GetPostReactionsParams) => {
  await assertCanViewPost(postId, userId);

  const decoded = decodeCursor(cursor, timeIdCursorSchema);
  const where: Prisma.ReactionWhereInput = {
    postId,
    ...(reactionType ? { reactionType } : {}),
  };

  const [stats, rows] = await Promise.all([
    postRepo.getPostReactionStats(postId),
    postRepo.listReactions(
      decoded
        ? {
            AND: [
              where,
              buildKeysetWhere([
                { field: "createdAt", value: decoded.c, direction: "desc" },
                { field: "id", value: decoded.i, direction: "desc" },
              ]),
            ],
          }
        : where,
      limit + 1,
    ),
  ]);

  const summary = {
    ...defaultReactionSummary(),
    ...(stats.reactionSummary as Partial<Record<ReactionType, number>>),
  };

  const page = sliceWithCursor(rows, limit, (reaction) => ({
    c: reaction.createdAt.toISOString(),
    i: reaction.id,
  }));

  const items = await Promise.all(
    page.items.map(async (reaction) => ({
      id: reaction.id,
      reactionType: reaction.reactionType,
      createdAt: reaction.createdAt,
      user: {
        id: reaction.user.id,
        fullName: reaction.user.fullName,
        profile: reaction.user.profile
          ? {
              avatarUrl: reaction.user.profile.avatarKey
                ? await getFileUrl(reaction.user.profile.avatarKey, 24 * 60 * 60)
                : null,
            }
          : null,
      },
    })),
  );

  return {
    summary,
    total: reactionType ? summary[reactionType] : stats.reactionCount,
    items,
    hasMore: page.hasMore,
    nextCursor: page.nextCursor,
  };
};

export const toggleSavePostService = async ({
  postId,
  userId,
}: {
  postId: number;
  userId: number;
}) => {
  await assertCanInteractWithPost(postId, userId);

  const existed = await postRepo.getSavedPost(userId, postId);

  if (existed) {
    await postRepo.unsavePost(userId, postId);
    return { isSaved: false };
  }

  await postRepo.savePost(userId, postId);
  return { isSaved: true };
};

export const getSavedPostListService = async ({
  userId,
  cursor,
  limit = 10,
}: {
  userId: number;
  cursor?: string;
  limit?: number;
}) => {
  const decoded = decodeCursor(cursor, timeIdCursorSchema);
  const rows = await postRepo.getSavedPostList(
    userId,
    limit + 1,
    decoded
      ? buildKeysetWhere([
          { field: "savedAt", value: decoded.c, direction: "desc" },
          { field: "id", value: decoded.i, direction: "desc" },
        ])
      : undefined,
  );

  const page = sliceWithCursor(rows, limit, (item) => ({
    c: item.savedAt.toISOString(),
    i: item.id,
  }));

  const postsWithAttachmentUrls = await attachUrlsToPostAttachments(
    page.items.map((item) => item.post),
  );
  const maskedPosts = await maskPostAuthorsAcrossGroups(
    userId,
    postsWithAttachmentUrls,
  );

  return {
    limit,
    hasMore: page.hasMore,
    nextCursor: page.nextCursor,
    posts: await attachPostEnhancements(maskedPosts, userId),
  };
};

export const getUserPostListService = async ({
  viewerId,
  authorId,
  cursor,
  limit = 10,
}: {
  viewerId: number;
  authorId: number;
  cursor?: string;
  limit?: number;
}) => {
  const author = await postRepo.getUser(authorId);
  if (!author) {
    throw new AppError(404, "Người dùng không tồn tại");
  }

  const decoded = decodeCursor(cursor, timeIdCursorSchema);
  const rows = await postRepo.getUserVisiblePosts(
    authorId,
    viewerId,
    limit + 1,
    decoded
      ? buildKeysetWhere([
          { field: "createdAt", value: decoded.c, direction: "desc" },
          { field: "id", value: decoded.i, direction: "desc" },
        ])
      : undefined,
  );

  const page = sliceWithCursor(rows, limit, (post) => ({
    c: post.createdAt.toISOString(),
    i: post.id,
  }));
  const postsWithAttachmentUrls = await attachUrlsToPostAttachments(page.items);

  return {
    limit,
    hasMore: page.hasMore,
    nextCursor: page.nextCursor,
    posts: await attachPostEnhancements(postsWithAttachmentUrls, viewerId),
  };
};

export const pinPostByUserId = async (
  postId: number,
  userId: number,
  groupId: number | null,
  isPinned: boolean,
) => {
  const post = await postRepo.getPostRaw(postId);

  if (!post || post.groupId !== groupId) {
    throw new AppError(404, "Không tìm thấy bài post");
  }

  if (groupId === null) {
    const currentUser = await postRepo.getUser(userId);

    if (!currentUser || !can(currentUser.role, "post.pin_global")) {
      throw new AppError(403, "Bạn không có quyền thực hiện thao tác này");
    }
  } else {
    const member = await postRepo.getMembership(groupId, userId);

    if (!member || member.memberRole === GroupMemberRole.MEMBER) {
      throw new AppError(403, "Bạn không có quyền thực hiện thao tác này");
    }
  }

  const updated = await postRepo.updatePinStatus(postId, isPinned);

  runInBackground("notifyPostPinned", () =>
    notifyPostPinned(postId, userId, isPinned),
  );

  return updated;
};
