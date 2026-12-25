import { useEffect, useState } from "react";
import {
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { CommentApi } from "@/features/new-feed/api/comment.api";
import type {
  CommentApiResponse,
  CommentItemType,
  RepliesApiResponse,
} from "@/features/new-feed/types/comment.type";
import CommentInput from "@/features/new-feed/components/CommentInput";
import CommentItem from "@/features/new-feed/components/CommentItem";
import type { MentionUser } from "@/features/mention/utils/mention";
import { updatePostInCache } from "@/features/new-feed/queries/post-queries";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "@/utils/get-error-message";

type CommentSectionProps = {
  postId: number;
  canPinComment?: boolean;
  allowAnonymousComment?: boolean;
  mentionCandidates?: MentionUser[];
  excludeMentionUserId?: number;
};

type CommentPage = { items: CommentItemType[]; nextCursor: string | null };

const PAGE_SIZE = 10;

const commentKeys = {
  root: (postId: number) => ["comments", "post", postId] as const,
  replies: (commentId: number) => ["comments", "replies", commentId] as const,
};

const toCommentPage = (
  data: CommentApiResponse | RepliesApiResponse,
  items: CommentItemType[],
): CommentPage => ({
  items,
  nextCursor: data.hasMore ? data.nextCursor : null,
});

const sortComments = (items: CommentItemType[]) =>
  [...items].sort((a, b) => {
    if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
      return a.isPinned ? -1 : 1;
    }

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

const mapPages = (
  data: InfiniteData<CommentPage> | undefined,
  map: (items: CommentItemType[], pageIndex: number) => CommentItemType[],
) =>
  data && {
    ...data,
    pages: data.pages.map((page, index) => ({
      ...page,
      items: map(page.items, index),
    })),
  };

const flattenComments = (data?: InfiniteData<CommentPage>) => {
  const seen = new Set<number>();
  return (data?.pages ?? [])
    .flatMap((page) => page.items)
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
};

type CommentRepliesProps = {
  comment: CommentItemType;
  allowAnonymousComment: boolean;
  mentionCandidates?: MentionUser[];
  excludeMentionUserId?: number;
  expanded: boolean;
  onExpand: () => void;
  onDeleted: (commentId: number) => void;
  onUpdated: (commentId: number, content: string) => void;
};

const CommentReplies = ({
  comment,
  allowAnonymousComment,
  mentionCandidates,
  excludeMentionUserId,
  expanded,
  onExpand,
  onDeleted,
  onUpdated,
}: CommentRepliesProps) => {
  const { t } = useTranslation();
  const repliesQuery = useInfiniteQuery({
    queryKey: commentKeys.replies(comment.id),
    queryFn: async ({ pageParam }) => {
      const data = (
        await CommentApi.getReplies(comment.id, pageParam, PAGE_SIZE)
      ).data;
      return toCommentPage(data, data.replies ?? []);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: expanded,
  });

  useEffect(() => {
    if (repliesQuery.isError) {
      toast.error(getErrorMessage(repliesQuery.error, t("common.genericError")));
    }
  }, [repliesQuery.isError, repliesQuery.error, t]);

  const replies = flattenComments(repliesQuery.data);
  const replyCount = comment.replyCount ?? 0;

  if (!expanded) {
    return replyCount > 0 ? (
      <button
        type="button"
        onClick={onExpand}
        className="ml-10 text-xs font-semibold text-slate-500 hover:text-blue-700"
      >
        {t("pages.posts.viewReplies", { count: replyCount })}
      </button>
    ) : null;
  }

  return (
    <>
      {replies.map((reply) => (
        <CommentItem
          key={reply.id}
          comment={reply}
          isReply
          allowAnonymousComment={allowAnonymousComment}
          mentionCandidates={mentionCandidates}
          excludeMentionUserId={excludeMentionUserId}
          onDeleted={onDeleted}
          onUpdated={onUpdated}
        />
      ))}

      {repliesQuery.hasNextPage && (
        <button
          type="button"
          disabled={repliesQuery.isFetchingNextPage}
          onClick={() => repliesQuery.fetchNextPage()}
          className="ml-10 text-xs font-semibold text-slate-500 hover:text-blue-700 disabled:opacity-60"
        >
          {t("pages.posts.viewMoreReplies")}
        </button>
      )}
    </>
  );
};

const CommentSection = ({
  postId,
  canPinComment = false,
  allowAnonymousComment = false,
  mentionCandidates,
  excludeMentionUserId,
}: CommentSectionProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [expandedReplies, setExpandedReplies] = useState<Set<number>>(
    () => new Set(),
  );

  const commentsQuery = useInfiniteQuery({
    queryKey: commentKeys.root(postId),
    queryFn: async ({ pageParam }) => {
      const data = (await CommentApi.getComments(postId, pageParam, PAGE_SIZE))
        .data;
      return toCommentPage(data, data.comments ?? []);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  useEffect(() => {
    if (commentsQuery.isError) {
      toast.error(
        getErrorMessage(commentsQuery.error, t("common.genericError")),
      );
    }
  }, [commentsQuery.isError, commentsQuery.error, t]);

  const comments = sortComments(flattenComments(commentsQuery.data));

  const setRootComments = (
    map: (items: CommentItemType[], pageIndex: number) => CommentItemType[],
  ) =>
    queryClient.setQueryData<InfiniteData<CommentPage>>(
      commentKeys.root(postId),
      (data) => mapPages(data, map),
    );

  const setAllReplies = (
    map: (items: CommentItemType[]) => CommentItemType[],
  ) =>
    queryClient.setQueriesData<InfiniteData<CommentPage>>(
      { queryKey: ["comments", "replies"] },
      (data) => mapPages(data, map),
    );

  const adjustPostCommentCount = (delta: number) =>
    updatePostInCache(queryClient, postId, (post) => ({
      ...post,
      stats: {
        ...post.stats,
        comments: Math.max(0, post.stats.comments + delta),
      },
    }));

  const handleCreateComment = async (
    content: string,
    isAnonymous?: boolean,
    mentionedUserIds?: number[],
    mentionAll?: boolean,
  ) => {
    try {
      setCreating(true);

      const res = await CommentApi.createComment(
        postId,
        content,
        isAnonymous,
        mentionedUserIds,
        mentionAll,
      );
      const newComment: CommentItemType = res.data;

      setRootComments((items, pageIndex) =>
        pageIndex === 0 ? [newComment, ...items] : items,
      );
      adjustPostCommentCount(1);
    } catch (error: unknown) {
      console.error("Create comment failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    } finally {
      setCreating(false);
    }
  };

  const handleDeleted = (commentId: number) => {
    const rootComment = flattenComments(
      queryClient.getQueryData<InfiniteData<CommentPage>>(
        commentKeys.root(postId),
      ),
    ).find((item) => item.id === commentId);
    setRootComments((items) => items.filter((item) => item.id !== commentId));
    setAllReplies((items) => items.filter((item) => item.id !== commentId));
    queryClient.removeQueries({ queryKey: commentKeys.replies(commentId) });
    adjustPostCommentCount(-1 - (rootComment?.replyCount ?? 0));
  };

  const handleUpdated = (commentId: number, content: string) => {
    const update = (items: CommentItemType[]) =>
      items.map((item) => (item.id === commentId ? { ...item, content } : item));
    setRootComments(update);
    setAllReplies(update);
  };

  const handlePinned = (commentId: number, isPinned: boolean) => {
    setRootComments((items) =>
      items.map((item) => {
        if (item.id === commentId) return { ...item, isPinned };
        return isPinned ? { ...item, isPinned: false } : item;
      }),
    );
  };

  const handleReplyCreated = (parentId: number, reply: CommentItemType) => {
    setRootComments((items) =>
      items.map((item) =>
        item.id === parentId
          ? { ...item, replyCount: item.replyCount + 1 }
          : item,
      ),
    );
    adjustPostCommentCount(1);

    if (expandedReplies.has(parentId)) {
      queryClient.setQueryData<InfiniteData<CommentPage>>(
        commentKeys.replies(parentId),
        (data) =>
          mapPages(data, (items, pageIndex) =>
            pageIndex === data!.pages.length - 1 ? [...items, reply] : items,
          ),
      );
    } else {
      setExpandedReplies((prev) => new Set(prev).add(parentId));
    }
  };

  const loading = commentsQuery.isPending || commentsQuery.isFetchingNextPage;

  return (
    <div className="space-y-4">
      <CommentInput
        loading={creating}
        placeholder={t("pages.posts.writeComment")}
        allowAnonymous={allowAnonymousComment}
        mentionCandidates={mentionCandidates}
        excludeMentionUserId={excludeMentionUserId}
        onSubmit={handleCreateComment}
      />

      <div className="space-y-4">
        {comments.map((comment) => (
          <div key={comment.id} className="space-y-2">
            <CommentItem
              comment={comment}
              allowAnonymousComment={allowAnonymousComment}
              canPinComment={canPinComment}
              mentionCandidates={mentionCandidates}
              excludeMentionUserId={excludeMentionUserId}
              onDeleted={handleDeleted}
              onUpdated={handleUpdated}
              onPinned={handlePinned}
              onReplyCreated={handleReplyCreated}
            />

            <CommentReplies
              comment={comment}
              allowAnonymousComment={allowAnonymousComment}
              mentionCandidates={mentionCandidates}
              excludeMentionUserId={excludeMentionUserId}
              expanded={expandedReplies.has(comment.id)}
              onExpand={() =>
                setExpandedReplies((prev) => new Set(prev).add(comment.id))
              }
              onDeleted={handleDeleted}
              onUpdated={handleUpdated}
            />
          </div>
        ))}
      </div>

      {loading && (
        <div className="text-center text-xs text-slate-500">
          {t("pages.posts.loadingComments")}
        </div>
      )}

      {commentsQuery.hasNextPage && !commentsQuery.isFetchingNextPage && (
        <button
          type="button"
          onClick={() => commentsQuery.fetchNextPage()}
          className="text-xs font-semibold text-slate-500 hover:text-blue-700"
        >
          {t("pages.posts.viewMoreComments")}
        </button>
      )}

      {!loading && comments.length === 0 && (
        <div className="text-center text-sm text-slate-500">
          {t("pages.posts.noComments")}
        </div>
      )}
    </div>
  );
};

export default CommentSection;
