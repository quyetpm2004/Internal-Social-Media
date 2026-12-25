import { useEffect, useState } from "react";
import { Bookmark, Link2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import type { PostCardProps } from "@/features/new-feed/types/post.type";
import { ReactionApi } from "@/features/new-feed/api/reaction.api";
import { PostsApi } from "@/features/new-feed/api/post.api";
import CommentSection from "@/features/new-feed/components/CommentSection";
import PostAttachments from "@/features/new-feed/components/PostAttachments";
import PostEditForm from "@/features/new-feed/components/PostEditForm";
import PostHeader from "@/features/new-feed/components/PostHeader";
import PostReactionsModal from "@/features/new-feed/components/PostReactionsModal";
import ReactionPicker from "@/features/new-feed/components/ReactionPicker";
import ReactionSummaryIcons from "@/features/new-feed/components/ReactionSummaryIcons";
import RichTextContent from "@/features/new-feed/components/RichTextContent";
import { useOptimisticReaction } from "@/features/new-feed/hooks/use-optimistic-reaction";
import { useAuthStore } from "@/features/auth/store/auth.store";
import ConfirmModal from "@/components/common/ConfirmModal";
import PollCard from "@/components/poll/PollCard";
import EventCard from "@/components/event/EventCard";
import type { PollSummary } from "@/types/poll.type";
import type { EventSummary } from "@/types/event.type";
import { getErrorMessage } from "@/utils/get-error-message";
import { useQueryClient } from "@tanstack/react-query";
import {
  patchPostInCache,
  postKeys,
  removePostFromCache,
  updatePostInCache,
} from "@/features/new-feed/queries/post-queries";

const PostCard: React.FC<PostCardProps> = ({
  id: postId,
  author,
  role,
  time,
  content,
  contentFormat,
  attachments = [],
  isPinned = false,
  stats,
  currentReaction: initialReaction = null,
  reactionSummary: initialReactionSummary,
  isSaved: initialIsSaved = false,
  onDeleted,
  onCopied,
  canPinPost,
  pinGroupId = null,
  onPinned,
  allowAnonymousComment = false,
  showComment = false,
  mentionCandidates,
  excludeMentionUserId,
  poll: initialPoll = null,
  event: initialEvent = null,
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [showComments, setShowComments] = useState(showComment);
  const [poll, setPoll] = useState<PollSummary | null>(initialPoll);
  const [event, setEvent] = useState<EventSummary | null>(initialEvent);
  const [showReactionsModal, setShowReactionsModal] = useState(false);
  const [editingPost, setEditingPost] = useState(false);
  const [displayContent, setDisplayContent] = useState(content);
  const [displayFormat, setDisplayFormat] = useState(contentFormat);
  const [openConfirmPinPost, setOpenConfirmPinPost] = useState(false);
  const [openConfirmDelete, setOpenConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isSaved, setIsSaved] = useState(Boolean(initialIsSaved));
  const [savingPost, setSavingPost] = useState(false);

  const { currentReaction, reactionCount, reactionSummary, react } =
    useOptimisticReaction({
      initialReaction,
      initialCount: stats.likes,
      initialSummary: initialReactionSummary,
      request: async (reactionType) => {
        const result = (await ReactionApi.reactToPost(postId, reactionType))
          .data;
        updatePostInCache(queryClient, postId, (post) => ({
          ...post,
          currentReaction: result.currentReaction,
          stats: { ...post.stats, likes: result.reactionCount },
          reactionSummary: result.reactionSummary ?? post.reactionSummary,
        }));
        return result;
      },
      onError: (error) =>
        toast.error(getErrorMessage(error, t("common.genericError"))),
    });

  useEffect(() => {
    setPoll(initialPoll);
  }, [initialPoll]);
  useEffect(() => {
    setEvent(initialEvent);
  }, [initialEvent]);
  useEffect(() => {
    setIsSaved(Boolean(initialIsSaved));
  }, [initialIsSaved]);
  useEffect(() => {
    if (!editingPost) {
      setDisplayContent(content);
      setDisplayFormat(contentFormat);
    }
  }, [content, contentFormat, editingPost]);

  const showPostContent =
    (!poll || displayContent.trim() !== poll.question.trim()) &&
    (!event || displayContent.trim() !== event.title.trim());
  const isOwner = user?.id === author.id;

  const handleDeletePost = async () => {
    try {
      setDeleting(true);
      await PostsApi.deletePost(postId);
      setOpenConfirmDelete(false);
      removePostFromCache(queryClient, postId);
      onDeleted?.(postId);
    } catch (error: unknown) {
      console.error("Delete post failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleSavePost = async () => {
    if (savingPost) return;
    try {
      setSavingPost(true);
      const res = await PostsApi.toggleSavePost(postId);
      const nextSaved = res.data.isSaved;
      setIsSaved(nextSaved);
      patchPostInCache(queryClient, postId, { isSaved: nextSaved });
      queryClient.invalidateQueries({ queryKey: postKeys.saved() });
      toast.success(
        nextSaved ? t("pages.posts.saved") : t("pages.posts.unsaved"),
      );
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("pages.posts.saveFailed")));
    } finally {
      setSavingPost(false);
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-white shadow-sm dark:bg-slate-900 ${
        isPinned
          ? "border-blue-200 ring-1 ring-blue-500/15 dark:border-blue-900"
          : "border-slate-200/80 dark:border-slate-800"
      }`}
    >
      <div className="p-6">
        <PostHeader
          author={author}
          role={role}
          time={time}
          isPinned={isPinned}
          canPin={Boolean(canPinPost)}
          isOwner={isOwner}
          onTogglePin={() => setOpenConfirmPinPost(true)}
          onEdit={() => setEditingPost(true)}
          onDelete={() => setOpenConfirmDelete(true)}
        />

        {editingPost ? (
          <PostEditForm
            postId={postId}
            content={displayContent}
            poll={poll}
            event={event}
            showPostContent={showPostContent}
            mentionCandidates={mentionCandidates}
            excludeMentionUserId={excludeMentionUserId}
            onCancel={() => setEditingPost(false)}
            onSaved={(updated) => {
              setDisplayContent(updated.content);
              setDisplayFormat(updated.contentFormat);
              if (poll) setPoll(updated.poll ?? null);
              if (event) setEvent(updated.event ?? null);
              patchPostInCache(queryClient, postId, {
                content: updated.content,
                contentFormat: updated.contentFormat,
                poll: updated.poll ?? null,
                event: updated.event ?? null,
              });
              setEditingPost(false);
            }}
          />
        ) : (
          <>
            {showPostContent && (
              <RichTextContent
                content={displayContent}
                contentFormat={displayFormat}
                className="mb-4"
              />
            )}
            {poll && (
              <div className="mb-4">
                <PollCard
                  poll={poll}
                  onVote={(nextPoll) => {
                    setPoll(nextPoll);
                    patchPostInCache(queryClient, postId, { poll: nextPoll });
                  }}
                />
              </div>
            )}
            {event && (
              <div className="mb-4">
                <EventCard
                  event={event}
                  onUpdated={(nextEvent) => {
                    setEvent(nextEvent);
                    patchPostInCache(queryClient, postId, { event: nextEvent });
                  }}
                />
              </div>
            )}
          </>
        )}

        <PostAttachments attachments={attachments} />

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-5 min-w-0">
            <ReactionPicker
              currentReaction={currentReaction}
              count={reactionCount}
              onReact={react}
            />

            <button
              type="button"
              onClick={() => setShowComments((prev) => !prev)}
              aria-label={t("pages.posts.comment")}
              aria-expanded={showComments}
              className="flex items-center gap-2 text-slate-500 hover:text-blue-700 transition-colors"
            >
              <MessageSquare size={18} />
              {stats.comments > 0 && (
                <span className="text-xs font-semibold">{stats.comments}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onCopied?.(postId)}
              className="flex items-center gap-2 text-slate-500 hover:text-blue-700 transition-colors"
              title={t("common.copyLink")}
              aria-label={t("common.copyLink")}
            >
              <Link2 size={18} />
            </button>

            <button
              type="button"
              onClick={handleToggleSavePost}
              disabled={savingPost}
              aria-pressed={isSaved}
              className={`flex items-center gap-2 transition-colors disabled:opacity-60 ${
                isSaved ? "text-blue-700" : "text-slate-500 hover:text-blue-700"
              }`}
              title={
                isSaved ? t("pages.posts.savedState") : t("pages.posts.save")
              }
            >
              <Bookmark size={18} className={isSaved ? "fill-current" : ""} />
            </button>
          </div>

          {reactionCount > 0 && (
            <button
              type="button"
              onClick={() => setShowReactionsModal(true)}
              className="flex shrink-0 items-center rounded-full px-1 py-0.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
              title={t("pages.posts.viewReactions")}
            >
              <ReactionSummaryIcons summary={reactionSummary} />
            </button>
          )}
        </div>

        {showComments && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <CommentSection
              postId={postId}
              canPinComment={isOwner || Boolean(canPinPost)}
              allowAnonymousComment={allowAnonymousComment}
              mentionCandidates={mentionCandidates}
              excludeMentionUserId={excludeMentionUserId}
            />
          </div>
        )}
      </div>

      {showReactionsModal && (
        <PostReactionsModal
          postId={postId}
          open={showReactionsModal}
          onClose={() => setShowReactionsModal(false)}
          initialSummary={reactionSummary}
        />
      )}

      <ConfirmModal
        open={openConfirmDelete}
        title={t("pages.posts.delete")}
        description={t("pages.posts.deleteConfirm")}
        confirmText={t("pages.posts.delete")}
        variant="danger"
        loading={deleting}
        onCancel={() => setOpenConfirmDelete(false)}
        onConfirm={handleDeletePost}
      />

      {canPinPost && onPinned && (
        <ConfirmModal
          open={openConfirmPinPost}
          title={
            isPinned ? t("pages.posts.unpinTitle") : t("pages.posts.pinTitle")
          }
          description={
            isPinned
              ? t("pages.posts.unpinConfirm")
              : t("pages.posts.pinConfirm")
          }
          confirmText={t("common.confirm")}
          variant="primary"
          onCancel={() => setOpenConfirmPinPost(false)}
          onConfirm={async () => {
            setOpenConfirmPinPost(false);
            await onPinned(postId, pinGroupId, !isPinned);
          }}
        />
      )}
    </div>
  );
};

export default PostCard;
