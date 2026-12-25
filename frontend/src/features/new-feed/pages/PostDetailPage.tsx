import { useNavigate, useParams } from "react-router-dom";
import PostCard from "@/features/new-feed/components/PostCard";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePostDetailQuery } from "@/features/new-feed/queries/post-queries";

const PostDetailPage = () => {
  const { t } = useTranslation();
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const numericPostId = Number(postId);
  const { data: post, isLoading: loading } = usePostDetailQuery(
    Number.isFinite(numericPostId) && numericPostId > 0
      ? numericPostId
      : undefined,
  );

  const handleGoBack = () => {
    navigate(-1);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-96">
        <p>{t("common.loading")}</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="flex justify-center items-center h-96 text-red-500">
        {t("pages.posts.notFound")}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-3 py-6 sm:px-5 md:py-8">
      <div className="md:hidden">
        <button
          onClick={handleGoBack}
          className="text-sm text-slate-500 hover:text-slate-700 pb-4 dark:hover:text-slate-300 flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span className="font-medium">{t("common.back")}</span>
        </button>
      </div>
      <PostCard
        {...post}
        showComment={true}
        onDeleted={() => navigate(-1)}
      />
    </div>
  );
};

export default PostDetailPage;
