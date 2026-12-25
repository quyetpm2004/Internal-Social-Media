import type { CommentReactionType } from "@/features/new-feed/api/comment.api";

export type CommentUser = {
  id: number;
  fullName: string;
  isAnonymous?: boolean;
  profile: {
    avatarUrl?: string | null;
  };
  department?: { name: string } | null;
  position?: { name: string } | null;
};

export type CommentItemType = {
  id: number;
  postId: number;
  userId: number;
  parentCommentId: number | null;
  content: string;
  status: string;
  isAnonymous?: boolean;
  createdAt: string;
  updatedAt: string;
  user: CommentUser;
  mentions: unknown[];
  replyCount: number;
  reactionCount: number;
  currentReaction?: CommentReactionType | null;
  isPinned?: boolean;
};

export interface CommentApiResponse {
  comments: CommentItemType[];
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface RepliesApiResponse {
  replies: CommentItemType[];
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}
