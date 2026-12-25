import React, { useEffect, useMemo } from "react";
import { formatShortDate } from "@/utils/date-locale";
import type { Post } from "@/features/new-feed/types/post.type";
import PostCreator from "@/features/new-feed/components/PostCreator";
import PostCard from "@/features/new-feed/components/PostCard";
import { useOutletContext, useParams } from "react-router-dom";
import AboutSidebar from "@/features/group/components/group-detail/main-detail/AboutSidebar";
import { toast } from "sonner";
import type { GroupDetail } from "@/features/group/types/group.type";
import type { GroupOutletContext } from "../types/group-outlet.type";
import { PostsApi } from "@/features/new-feed/api/post.api";
import { useTranslation } from "react-i18next";
import { mapGroupMembersToMentionCandidates } from "@/features/mention/utils/mention";
import { useAuthStore } from "@/features/auth/store/auth.store";
import { Loader2, MessageSquare, Pin } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  firstPagePinned,
  flattenPosts,
  invalidatePostLists,
  useGroupPostsQuery,
} from "@/features/new-feed/queries/post-queries";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { getErrorMessage } from "@/utils/get-error-message";

const GroupFeedPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { groupId } = useParams();
  const outletContext = useOutletContext<GroupOutletContext>();
  const { canManageMembers } = outletContext;
  const numericGroupId = Number(groupId);

  const { isMember, groupDetail } = useOutletContext<{
    isMember: boolean;
    groupDetail: GroupDetail | null;
  }>();

  const allowAnonymous = groupDetail?.allowAnonymousJoin ?? false;
  const currentUser = useAuthStore((state) => state.user);
  const groupMembers = groupDetail?.members;
  const mentionCandidates = useMemo(
    () =>
      groupMembers ? mapGroupMembersToMentionCandidates(groupMembers) : undefined,
    [groupMembers],
  );

  const postsQuery = useGroupPostsQuery(groupId);
  const posts = flattenPosts(postsQuery.data);
  const pinnedPosts = firstPagePinned(postsQuery.data);
  const initialLoading = postsQuery.isPending && Boolean(groupId);
  const hasMore = Boolean(postsQuery.hasNextPage);
  const loadMoreRef = useInfiniteScroll({
    hasNextPage: hasMore,
    isFetchingNextPage: postsQuery.isFetchingNextPage,
    fetchNextPage: postsQuery.fetchNextPage,
  });

  useEffect(() => {
    if (postsQuery.isError) {
      toast.error(getErrorMessage(postsQuery.error, t("common.genericError")));
    }
  }, [postsQuery.isError, postsQuery.error, t]);

  if (!groupId) {
    return (
      <div className="p-4 text-center text-sm text-slate-500 bg-white rounded-xl">
        {t("pages.groups.notFound")}
      </div>
    );
  }

  const handleCopyGroupLink = (postId: number) => {
    const postLink = `${import.meta.env.VITE_BASE_URL_FRONTEND}/groups/${groupId}/posts/${postId}`;
    navigator.clipboard.writeText(postLink);
    toast.success(t("pages.posts.copyLinkSuccess"));
  };

  const handlePinPost = async (
    postId: number,
    pinGroupId: number | null,
    willPin: boolean,
  ) => {
    try {
      await PostsApi.pinPost(postId, pinGroupId, willPin);
      await invalidatePostLists(queryClient);
      toast.success(
        willPin ? t("pages.posts.pinSuccess") : t("pages.posts.unpinSuccess"),
      );
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("common.genericError")));
    }
  };

  const renderPost = (post: Post, keyPrefix = "") => (
    <PostCard
      key={`${keyPrefix}${post.id}`}
      {...post}
      onCopied={handleCopyGroupLink}
      canPinPost={canManageMembers}
      pinGroupId={numericGroupId}
      onPinned={handlePinPost}
      allowAnonymousComment={allowAnonymous}
      mentionCandidates={mentionCandidates}
      excludeMentionUserId={currentUser?.id}
    />
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        {isMember && (
          <PostCreator
            groupVisibility="GROUP"
            allowAnonymousPost={allowAnonymous}
            mentionCandidates={mentionCandidates}
            excludeMentionUserId={currentUser?.id}
          />
        )}

        {initialLoading && (
          <>
            <p className="sr-only">{t("pages.groups.loadingPosts")}</p>
            <div
              className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              aria-hidden
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="space-y-2">
                  <div className="h-3 w-32 rounded-full bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2.5 w-20 rounded-full bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800" />
                <div className="h-3 w-4/5 rounded-full bg-slate-100 dark:bg-slate-800" />
              </div>
            </div>
          </>
        )}

        {!initialLoading && pinnedPosts.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 px-1 text-xs font-semibold tracking-wide text-blue-700 uppercase">
              <Pin size={13} className="fill-current" />
              {t("pages.newsFeed.pinnedLabel")}
            </div>
            <div className="space-y-4">
              {pinnedPosts.map((post) => renderPost(post, "pinned-"))}
            </div>
          </div>
        )}

        {posts.length > 0 && (
          <div className="space-y-4">{posts.map((post) => renderPost(post))}</div>
        )}

        {!initialLoading && posts.length === 0 && pinnedPosts.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/40">
              <MessageSquare size={22} />
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {t("pages.groups.emptyDiscussion")}
            </p>
          </div>
        )}

        {postsQuery.isFetchingNextPage && (
          <div className="flex items-center justify-center gap-2 py-3 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("pages.groups.loadingMore")}
          </div>
        )}

        {!hasMore && !initialLoading && posts.length > 0 && (
          <div className="flex items-center gap-3 py-2 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            {t("pages.groups.noMorePosts")}
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>
        )}

        <div ref={loadMoreRef} className="h-4" />
      </div>

      <AboutSidebar
        description={groupDetail?.description}
        establishedDate={
          groupDetail?.createdAt ? formatShortDate(groupDetail.createdAt) : ""
        }
        department={groupDetail?.department?.name}
      />
    </div>
  );
};

export default GroupFeedPage;
