import { useEffect } from "react";
import { FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import PostCard from "@/features/new-feed/components/PostCard";
import {
  flattenPosts,
  useUserPostsQuery,
} from "@/features/new-feed/queries/post-queries";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { getErrorMessage } from "@/utils/get-error-message";

type ProfilePostsTabProps = {
  userId: number;
};

export default function ProfilePostsTab({ userId }: ProfilePostsTabProps) {
  const { t } = useTranslation();
  const postsQuery = useUserPostsQuery(userId);
  const posts = flattenPosts(postsQuery.data);
  const loadMoreRef = useInfiniteScroll({
    hasNextPage: Boolean(postsQuery.hasNextPage),
    isFetchingNextPage: postsQuery.isFetchingNextPage,
    fetchNextPage: postsQuery.fetchNextPage,
  });

  useEffect(() => {
    if (postsQuery.isError) {
      toast.error(getErrorMessage(postsQuery.error, t("common.genericError")));
    }
  }, [postsQuery.isError, postsQuery.error, t]);

  const handleCopyPostLink = (postId: number) => {
    const postLink = `${import.meta.env.VITE_BASE_URL_FRONTEND}/news-feed/${postId}`;
    navigator.clipboard.writeText(postLink);
    toast.success(t("pages.posts.copyLinkSuccess"));
  };

  if (postsQuery.isPending) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t("common.loading")}
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/40">
          <FileText size={22} />
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {t("profile.noPosts")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {posts.map((post) => (
        <PostCard key={post.id} {...post} onCopied={handleCopyPostLink} />
      ))}

      {postsQuery.isFetchingNextPage && (
        <div className="flex items-center justify-center gap-2 py-3 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("common.loading")}
        </div>
      )}

      <div ref={loadMoreRef} className="h-8" />
    </div>
  );
}
