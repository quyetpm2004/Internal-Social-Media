import { useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import PollForm from "@/components/poll/PollForm";
import EventForm from "@/components/event/EventForm";
import RichTextEditor from "@/features/new-feed/components/RichTextEditor";
import { PostsApi } from "@/features/new-feed/api/post.api";
import {
  isRichTextEmpty,
  sanitizePostHtml,
} from "@/features/new-feed/utils/rich-text";
import {
  buildEventUpdate,
  buildPollUpdate,
  eventToInput,
  isEventValid,
  isPollValid,
  pollToInput,
} from "@/features/new-feed/utils/post-edit";
import { extractMentionPayloadFromHtml } from "@/features/mention/utils/mention";
import { mapApiPostToPostCard } from "@/utils/formatTimeAgo";
import { getErrorMessage } from "@/utils/get-error-message";
import type { Post } from "@/features/new-feed/types/post.type";
import type { MentionUser } from "@/features/mention/utils/mention";
import type { PollInput, PollSummary } from "@/types/poll.type";
import type { EventInput, EventSummary } from "@/types/event.type";

type PostEditFormProps = {
  postId: number;
  content: string;
  poll: PollSummary | null;
  event: EventSummary | null;
  showPostContent: boolean;
  mentionCandidates?: MentionUser[];
  excludeMentionUserId?: number;
  onCancel: () => void;
  onSaved: (post: Post) => void;
};

export default function PostEditForm({
  postId,
  content,
  poll,
  event,
  showPostContent,
  mentionCandidates,
  excludeMentionUserId,
  onCancel,
  onSaved,
}: PostEditFormProps) {
  const { t } = useTranslation();
  const [editContent, setEditContent] = useState(content);
  const [editPoll, setEditPoll] = useState<PollInput | null>(() =>
    poll ? pollToInput(poll) : null,
  );
  const [editEvent, setEditEvent] = useState<EventInput | null>(() =>
    event ? eventToInput(event) : null,
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (saving) return;

    if (poll && editPoll && !isPollValid(editPoll)) {
      toast.error(t("pages.poll.invalidPoll"));
      return;
    }
    if (event && editEvent && !isEventValid(editEvent)) {
      toast.error(t("pages.event.invalidEvent"));
      return;
    }

    const hasAttachedContent = Boolean(poll || event);
    if (!hasAttachedContent && isRichTextEmpty(editContent)) return;

    const sanitizedContent =
      hasAttachedContent && !showPostContent
        ? ""
        : sanitizePostHtml(editContent);
    const mentionPayload = extractMentionPayloadFromHtml(sanitizedContent);

    try {
      setSaving(true);
      const res = await PostsApi.updatePost(postId, {
        content: sanitizedContent,
        contentFormat: "HTML",
        mentionedUserIds: mentionPayload.mentionedUserIds,
        mentionAll: mentionPayload.mentionAll,
        ...(poll && editPoll ? { poll: buildPollUpdate(poll, editPoll) } : {}),
        ...(event && editEvent ? { event: buildEventUpdate(editEvent) } : {}),
      });
      onSaved(mapApiPostToPostCard(res.data));
    } catch (error: unknown) {
      console.error("Update post failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mb-4 space-y-4">
      {poll && editPoll ? (
        <PollForm value={editPoll} onChange={setEditPoll} />
      ) : null}

      {event && editEvent ? (
        <EventForm value={editEvent} onChange={setEditEvent} />
      ) : null}

      {!poll && !event ? (
        <RichTextEditor
          value={editContent}
          onChange={setEditContent}
          mentionCandidates={mentionCandidates}
          excludeMentionUserId={excludeMentionUserId}
          minRows={3}
        />
      ) : showPostContent ? (
        <div>
          <p className="text-xs font-semibold text-slate-500 mb-2">
            {t("pages.posts.additionalContent")}
          </p>
          <RichTextEditor
            value={editContent}
            onChange={setEditContent}
            mentionCandidates={mentionCandidates}
            excludeMentionUserId={excludeMentionUserId}
            minRows={2}
          />
        </div>
      ) : null}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="px-3 py-1.5 rounded-lg text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-60 dark:hover:bg-slate-800"
        >
          {t("common.cancel")}
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-3 py-1.5 rounded-lg text-sm bg-blue-700 text-white font-semibold hover:bg-blue-800 disabled:opacity-60"
        >
          {t("pages.posts.save")}
        </button>
      </div>
    </div>
  );
}
