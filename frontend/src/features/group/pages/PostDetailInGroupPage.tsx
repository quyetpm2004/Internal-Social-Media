import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { formatShortDate } from "@/utils/date-locale";
import { useMemo } from "react";
import PostCard from "@/features/new-feed/components/PostCard";
import AboutSidebar from "@/features/group/components/group-detail/main-detail/AboutSidebar";
import type { GroupDetail } from "@/features/group/types/group.type";
import { useTranslation } from "react-i18next";
import { mapGroupMembersToMentionCandidates } from "@/features/mention/utils/mention";
import { useAuthStore } from "@/features/auth/store/auth.store";
import { useGroupPostDetailQuery } from "@/features/new-feed/queries/post-queries";

const PostDetailInGroupPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { groupId, postId } = useParams<{ groupId: string; postId: string }>();
  const numericPostId = Number(postId);
  const { data: post, isLoading: loading } = useGroupPostDetailQuery(
    groupId,
    Number.isFinite(numericPostId) && numericPostId > 0
      ? numericPostId
      : undefined,
  );
  const { groupDetail } = useOutletContext<{
    isMember: boolean;
    groupDetail: GroupDetail | null;
  }>();
  const currentUser = useAuthStore((state) => state.user);
  const groupMembers = groupDetail?.members;
  const mentionCandidates = useMemo(
    () =>
      groupMembers ? mapGroupMembersToMentionCandidates(groupMembers) : undefined,
    [groupMembers],
  );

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
    <div className="flex flex-col md:grid md:grid-cols-12 gap-8">
      <div className="md:col-span-8 space-y-6">
        <PostCard
          {...post}
          allowAnonymousComment={groupDetail?.allowAnonymousJoin ?? false}
          mentionCandidates={mentionCandidates}
          excludeMentionUserId={currentUser?.id}
          onDeleted={() => navigate(`/groups/${groupId}`)}
        />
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

export default PostDetailInGroupPage;
