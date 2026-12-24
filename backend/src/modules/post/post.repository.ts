import {
  CommentStatus,
  GroupMemberStatus,
  GroupStatus,
  PostContentFormat,
  PostStatus,
  PostVisibility,
  Prisma,
  ReactionType,
} from "@prisma/client";
import prisma from "@/shared/utils/prisma";
import { getPollInclude } from "@/modules/poll/poll.types";
import { postAuthorSelect } from "@/shared/utils/post-author";

type Tx = Prisma.TransactionClient;

// include dùng chung lúc lấy post
export function buildPostInclude(userId: number) {
  return {
    user: {
      select: postAuthorSelect,
    },
    group: {
      select: { id: true, groupName: true },
    },
    reactions: {
      where: { userId },
      select: { reactionType: true },
    },
    attachments: true,
    poll: getPollInclude(userId),
    event: true,
    savedBy: {
      where: { userId },
      select: { id: true },
    },
    _count: {
      select: {
        comments: { where: { status: CommentStatus.ACTIVE } },
        reactions: true,
      },
    },
  };
}

export function getEventAttendanceCounts(eventIds: number[]) {
  return prisma.eventAttendee.groupBy({
    by: ["eventId", "status"],
    where: { eventId: { in: eventIds } },
    _count: { _all: true },
  });
}

export function getViewerEventResponses(eventIds: number[], userId: number) {
  return prisma.eventAttendee.findMany({
    where: { eventId: { in: eventIds }, userId },
    select: { eventId: true, status: true },
  });
}

export async function getReactionSummaryForPosts(postIds: number[]) {
  if (postIds.length === 0) return [];

  return prisma.reaction.groupBy({
    by: ["postId", "reactionType"],
    where: { postId: { in: postIds } },
    _count: { reactionType: true },
  });
}

// đếm + group theo loại
export async function getPostReactionStats(postId: number) {
  const [reactionCount, rows] = await Promise.all([
    prisma.reaction.count({ where: { postId } }),
    prisma.reaction.groupBy({
      by: ["reactionType"],
      where: { postId },
      _count: { reactionType: true },
    }),
  ]);

  const reactionSummary: Record<string, number> = {};
  for (const row of rows) {
    reactionSummary[row.reactionType] = row._count.reactionType;
  }

  return { reactionCount, reactionSummary, rows };
}

export function getPinnedPosts(where: Prisma.PostWhereInput, userId: number) {
  return prisma.post.findMany({
    where: { ...where, isPinned: true },
    orderBy: { createdAt: "desc" },
    include: buildPostInclude(userId),
  });
}

const latestOrder: Prisma.PostOrderByWithRelationInput[] = [
  { createdAt: "desc" },
  { id: "desc" },
];

export function getLatestPosts(
  where: Prisma.PostWhereInput,
  userId: number,
  take: number,
) {
  return prisma.post.findMany({
    where: { ...where, isPinned: false },
    take,
    orderBy: latestOrder,
    include: buildPostInclude(userId),
  });
}

export function getTrendingCandidates(
  where: Prisma.PostWhereInput,
  take: number,
) {
  return prisma.post.findMany({
    where: { ...where, isPinned: false },
    take,
    orderBy: latestOrder,
    select: {
      id: true,
      createdAt: true,
      _count: {
        select: {
          reactions: true,
          comments: { where: { status: CommentStatus.ACTIVE } },
        },
      },
    },
  });
}

export function getPostsByIds(ids: number[], userId: number) {
  return prisma.post.findMany({
    where: { id: { in: ids } },
    include: buildPostInclude(userId),
  });
}

export function getUserVisiblePosts(
  authorId: number,
  viewerId: number,
  take: number,
  after?: Prisma.PostWhereInput,
) {
  return prisma.post.findMany({
    where: {
      AND: [
        {
          userId: authorId,
          status: PostStatus.ACTIVE,
          OR: [
            { groupId: null, visibility: PostVisibility.PUBLIC },
            {
              isAnonymous: false,
              group: {
                status: GroupStatus.ACTIVE,
                members: {
                  some: { userId: viewerId, status: GroupMemberStatus.ACTIVE },
                },
              },
            },
          ],
        },
        ...(after ? [after] : []),
      ],
    },
    orderBy: latestOrder,
    take,
    include: buildPostInclude(viewerId),
  });
}

export function getPostDetail(postId: number, userId: number) {
  return prisma.post.findUnique({
    where: { id: postId },
    include: buildPostInclude(userId),
  });
}

export function getPostRaw(postId: number) {
  return prisma.post.findUnique({ where: { id: postId } });
}

export function getPostBasic(postId: number) {
  return prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      userId: true,
      status: true,
      groupId: true,
      visibility: true,
    },
  });
}

export function getPostForEdit(postId: number) {
  return prisma.post.findUnique({
    where: { id: postId },
    select: {
      id: true,
      userId: true,
      status: true,
      groupId: true,
      poll: {
        include: {
          options: {
            orderBy: { sortOrder: "asc" },
            include: {
              _count: { select: { votes: true } },
            },
          },
        },
      },
      event: { select: { id: true } },
    },
  });
}

export function updatePinStatus(postId: number, isPinned: boolean) {
  return prisma.post.update({
    where: { id: postId },
    data: { isPinned },
  });
}

export function softDeletePost(postId: number) {
  return prisma.post.update({
    where: { id: postId },
    data: { status: PostStatus.DELETED, isPinned: false },
  });
}

export function getGroupForCreatePost(groupId: number) {
  return prisma.group.findUnique({
    where: { id: groupId },
    select: {
      id: true,
      status: true,
      postPermission: true,
      postApprovalRequired: true,
      allowAnonymousJoin: true,
    },
  });
}

export function getMembership(groupId: number, userId: number) {
  return prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
}

export function getReadyAttachments(attachmentIds: number[], userId: number) {
  return prisma.postAttachment.findMany({
    where: {
      id: { in: attachmentIds },
      uploadedById: userId,
      status: "READY",
    },
    select: { id: true },
  });
}

export function getUser(userId: number) {
  return prisma.user.findUnique({ where: { id: userId } });
}

type CreatePostInput = {
  userId: number;
  groupId: number | null;
  content: string;
  contentFormat: PostContentFormat;
  visibility: PostVisibility;
  status: PostStatus;
  isAnonymous: boolean;
};

export async function createPostWithRelations(opts: {
  data: CreatePostInput;
  attachmentIds: number[];
  // poll / event / mention gắn trong tx
  afterCreate?: (tx: Tx, postId: number) => Promise<void>;
}) {
  const { data, attachmentIds, afterCreate } = opts;

  return prisma.$transaction(async (tx) => {
    const created = await tx.post.create({
      data: {
        userId: data.userId,
        groupId: data.groupId,
        content: data.content,
        contentFormat: data.contentFormat,
        visibility: data.visibility,
        isPinned: false,
        status: data.status,
        isAnonymous: data.isAnonymous,
      },
    });

    // gắn ảnh đã upload sẵn vào post
    if (attachmentIds.length > 0) {
      await tx.postAttachment.updateMany({
        where: {
          id: { in: attachmentIds },
          uploadedById: data.userId,
          status: "READY",
        },
        data: {
          postId: created.id,
          status: "ACTIVE",
        },
      });
    }

    if (afterCreate) {
      await afterCreate(tx, created.id);
    }

    return tx.post.findUnique({
      where: { id: created.id },
      include: buildPostInclude(data.userId),
    });
  });
}

export async function updatePostWithRelations(opts: {
  postId: number;
  content: string;
  contentFormat: PostContentFormat;
  afterUpdate?: (tx: Tx) => Promise<void>;
}) {
  const { postId, content, contentFormat, afterUpdate } = opts;

  await prisma.$transaction(async (tx) => {
    await tx.post.update({
      where: { id: postId },
      data: { content, contentFormat },
    });

    if (afterUpdate) {
      await afterUpdate(tx);
    }
  });
}

export function getUserPostReaction(userId: number, postId: number) {
  return prisma.reaction.findUnique({
    where: { userId_postId: { userId, postId } },
  });
}

export function addReaction(
  userId: number,
  postId: number,
  reactionType: ReactionType,
) {
  return prisma.reaction.create({
    data: {
      userId,
      postId,
      commentId: null,
      reactionType,
    },
  });
}

export function removeReaction(userId: number, postId: number) {
  return prisma.reaction.delete({
    where: { userId_postId: { userId, postId } },
  });
}

export function changeReaction(
  userId: number,
  postId: number,
  reactionType: ReactionType,
) {
  return prisma.reaction.update({
    where: { userId_postId: { userId, postId } },
    data: { reactionType },
  });
}

export function listReactions(where: Prisma.ReactionWhereInput, take: number) {
  return prisma.reaction.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          profile: { select: { avatarKey: true } },
        },
      },
    },
  });
}

export function getSavedPost(userId: number, postId: number) {
  return prisma.savedPost.findUnique({
    where: { userId_postId: { userId, postId } },
  });
}

export function unsavePost(userId: number, postId: number) {
  return prisma.savedPost.delete({
    where: { userId_postId: { userId, postId } },
  });
}

export function savePost(userId: number, postId: number) {
  return prisma.savedPost.create({
    data: { userId, postId },
  });
}

export function getSavedPostList(
  userId: number,
  take: number,
  after?: Prisma.SavedPostWhereInput,
) {
  return prisma.savedPost.findMany({
    where: {
      ...after,
      userId,
      post: {
        status: PostStatus.ACTIVE,
        OR: [
          { groupId: null, visibility: PostVisibility.PUBLIC },
          {
            group: {
              members: {
                some: {
                  userId,
                  status: GroupMemberStatus.ACTIVE,
                },
              },
            },
          },
        ],
      },
    },
    orderBy: [{ savedAt: "desc" }, { id: "desc" }],
    take,
    include: {
      post: {
        include: buildPostInclude(userId),
      },
    },
  });
}
