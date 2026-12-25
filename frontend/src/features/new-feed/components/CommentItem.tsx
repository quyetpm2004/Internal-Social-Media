import { useState } from "react";
import { Pencil, Pin, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/common/ConfirmModal";
import { CommentApi } from "@/features/new-feed/api/comment.api";
import type { CommentItemType } from "@/features/new-feed/types/comment.type";
import CommentInput from "@/features/new-feed/components/CommentInput";
import MentionText from "@/features/mention/components/MentionText";
import MentionTextarea from "@/features/mention/components/MentionTextarea";
import {
  normalizeMentionRefs,
  textIncludesMentionAll,
  type MentionUser,
} from "@/features/mention/utils/mention";
import { toast } from "sonner";
import ReactionPicker from "@/features/new-feed/components/ReactionPicker";
import { useOptimisticReaction } from "@/features/new-feed/hooks/use-optimistic-reaction";
import { getDefaultAvatarUrl } from "@/lib/utils";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";
import { ANONYMOUS_MEMBER_NAME } from "@/features/group/utils/group-member";
import { formatTimeAgo } from "@/utils/formatTimeAgo";
import { useTranslation } from "react-i18next";
import { getErrorMessage } from "@/utils/get-error-message";

type CommentItemProps = {
  comment: CommentItemType;
  isReply?: boolean;
  allowAnonymousComment?: boolean;
  canPinComment?: boolean;
  mentionCandidates?: MentionUser[];
  excludeMentionUserId?: number;
  onDeleted: (commentId: number) => void;
  onUpdated: (commentId: number, content: string) => void;
  onPinned?: (commentId: number, isPinned: boolean) => void;
  onReplyCreated?: (parentId: number, reply: CommentItemType) => void;
};

const CommentItem = ({
  comment,
  isReply = false,
  allowAnonymousComment = false,
  canPinComment = false,
  mentionCandidates,
  excludeMentionUserId,
  onDeleted,
  onUpdated,
  onPinned,
  onReplyCreated,
}: CommentItemProps) => {
  const { t } = useTranslation();
  const [showReplyInput, setShowReplyInput] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [editMentionedUserIds, setEditMentionedUserIds] = useState<number[]>(
    () => normalizeMentionRefs(comment.mentions).map((mention) => mention.id),
  );
  const [editMentionAll, setEditMentionAll] = useState(false);

  const { currentReaction, reactionCount, react } = useOptimisticReaction({
    initialReaction: comment.currentReaction ?? null,
    initialCount: comment.reactionCount ?? 0,
    request: async (reactionType) =>
      (await CommentApi.reactComment(comment.id, reactionType)).data,
    onError: (error) => {
      console.error("React comment failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    },
  });
  const [isPinned, setIsPinned] = useState(Boolean(comment.isPinned));
  const [pinning, setPinning] = useState(false);
  const [openConfirmDelete, setOpenConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleUpdate = async () => {
    if (!editContent.trim()) return;

    try {
      const trimmed = editContent.trim();
      const mentionAll = editMentionAll || textIncludesMentionAll(trimmed);
      await CommentApi.updateComment(
        comment.id,
        trimmed,
        mentionAll ? [] : editMentionedUserIds,
        mentionAll,
      );
      onUpdated(comment.id, trimmed);
      setEditing(false);
    } catch (error: unknown) {
      console.error("Update comment failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    }
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      await CommentApi.deleteComment(comment.id);
      setOpenConfirmDelete(false);
      onDeleted(comment.id);
    } catch (error: unknown) {
      console.error("Delete comment failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    } finally {
      setDeleting(false);
    }
  };

  const handlePin = async () => {
    if (pinning) return;

    try {
      setPinning(true);
      const nextPinned = !isPinned;
      const res = await CommentApi.pinComment(comment.id, nextPinned);
      const data = res.data;

      setIsPinned(Boolean(data.isPinned));
      onPinned?.(comment.id, Boolean(data.isPinned));
      toast.success(
        data.isPinned
          ? t("pages.posts.pinCommentSuccess")
          : t("pages.posts.unpinCommentSuccess"),
      );
    } catch (error: unknown) {
      console.error("Pin comment failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    } finally {
      setPinning(false);
    }
  };

  const handleReply = async (
    content: string,
    isAnonymous?: boolean,
    mentionedUserIds?: number[],
    mentionAll?: boolean,
  ) => {
    try {
      const res = await CommentApi.replyComment(
        comment.id,
        content,
        isAnonymous,
        mentionedUserIds,
        mentionAll,
      );
      const newReply = res.data;

      onReplyCreated?.(comment.id, newReply);
      setShowReplyInput(false);
    } catch (error: unknown) {
      console.error("Reply comment failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    }
  };

  const displayName =
    comment.user.isAnonymous ||
    comment.isAnonymous ||
    comment.user.fullName === ANONYMOUS_MEMBER_NAME
      ? ANONYMOUS_MEMBER_NAME
      : comment.user.fullName;

  const isHiddenAuthor =
    comment.user.isAnonymous || comment.isAnonymous || comment.user.id === 0;

  return (
    <div className={`flex gap-2 ${isReply ? "ml-10" : ""}`}>
      {isHiddenAuthor ? (
        <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 shrink-0">
          <img
            src={getDefaultAvatarUrl(displayName)}
            alt={displayName}
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <MemberAvatarCard
          userId={comment.user.id}
          name={comment.user.fullName}
          avatarUrl={comment.user.profile?.avatarUrl}
          departmentName={comment.user.department?.name ?? ""}
          position={comment.user.position?.name}
          tone={comment.user.id}
          className="size-8 shrink-0 data-[size=sm]:size-8 **:data-[slot=avatar-fallback]:text-xs"
        />
      )}

      <div className="flex-1">
        {isPinned && !isReply && (
          <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-blue-700">
            <Pin size={12} className="fill-current" />
            <span>{t("pages.posts.pinnedComment")}</span>
          </div>
        )}

        <div
          className={`bg-slate-100 dark:bg-slate-800 rounded-2xl px-4 py-2 flex ${
            isPinned && !isReply
              ? "ring-1 ring-blue-200 dark:ring-blue-900/50"
              : ""
          }`}
        >
          <div className="flex-1">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {displayName}
            </div>

            {editing ? (
              <div className="mt-2 flex gap-2">
                <MentionTextarea
                  value={editContent}
                  onChange={setEditContent}
                  onMentionedUserIdsChange={setEditMentionedUserIds}
                  onMentionAllChange={setEditMentionAll}
                  mentionCandidates={mentionCandidates}
                  excludeMentionUserId={excludeMentionUserId}
                  className="flex-1 bg-white dark:bg-slate-900 rounded-lg px-3 py-2 text-sm outline-none text-slate-900 dark:text-slate-100"
                />

                <button
                  type="button"
                  onClick={handleUpdate}
                  className="text-xs text-blue-700 font-semibold"
                >
                  {t("pages.groups.saveChanges")}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setEditContent(comment.content);
                  }}
                  className="text-xs text-slate-500"
                >
                  {t("common.cancel")}
                </button>
              </div>
            ) : (
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                <MentionText
                  content={comment.content}
                  mentions={comment.mentions}
                />
              </p>
            )}
          </div>

          <span className="text-xs text-slate-500">
            {comment.updatedAt
              ? formatTimeAgo(comment.updatedAt)
              : formatTimeAgo(comment.createdAt)}
          </span>
        </div>

        <div className="flex items-center gap-3 mt-1 px-2 text-xs text-slate-500">
          <ReactionPicker
            variant="comment"
            currentReaction={currentReaction}
            count={reactionCount}
            onReact={react}
          />

          {!isReply && (
            <button
              type="button"
              onClick={() => setShowReplyInput((prev) => !prev)}
              className="font-semibold hover:text-blue-700"
            >
              {t("pages.posts.reply")}
            </button>
          )}

          {canPinComment && !isReply && (
            <button
              type="button"
              onClick={handlePin}
              disabled={pinning}
              className={`hover:text-blue-700 disabled:opacity-60 ${
                isPinned ? "text-blue-700" : ""
              }`}
              title={
                isPinned
                  ? t("pages.posts.unpinComment")
                  : t("pages.posts.pinComment")
              }
            >
              <Pin size={13} className={isPinned ? "fill-current" : ""} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setEditing(true)}
            className="hover:text-blue-700"
          >
            <Pencil size={13} />
          </button>

          <button
            type="button"
            onClick={() => setOpenConfirmDelete(true)}
            className="hover:text-red-600"
          >
            <Trash2 size={13} />
          </button>
        </div>

        <ConfirmModal
          open={openConfirmDelete}
          title={t("pages.posts.deleteCommentTitle")}
          description={t("pages.posts.deleteCommentConfirm")}
          confirmText={t("common.delete")}
          loading={deleting}
          onCancel={() => setOpenConfirmDelete(false)}
          onConfirm={handleDelete}
        />

        {showReplyInput && !isReply && (
          <div className="mt-2">
            <CommentInput
              autoFocus
              placeholder={t("pages.posts.writeReply")}
              allowAnonymous={allowAnonymousComment}
              mentionCandidates={mentionCandidates}
              excludeMentionUserId={excludeMentionUserId}
              onSubmit={handleReply}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default CommentItem;
