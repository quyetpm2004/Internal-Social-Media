import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import Modal from "@/components/shared/Modal";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ReactionApi,
  type ReactionSummary,
  type ReactionType,
} from "@/features/new-feed/api/reaction.api";
import { chatApi } from "@/features/chat/apis/chat.api";
import { useAuthStore } from "@/features/auth/store/auth.store";
import { getErrorMessage } from "@/utils/get-error-message";
import {
  REACTION_ICONS,
  REACTION_TYPES,
  emptyReactionSummary,
} from "@/features/new-feed/constants/reactions";
import MemberAvatarCard from "@/features/work/components/overview/MemberAvatarCard";

type PostReactionsModalProps = {
  postId: number;
  open: boolean;
  onClose: () => void;
  initialSummary?: ReactionSummary;
};

type ReactionTab = "ALL" | ReactionType;

const PostReactionsModal = ({
  postId,
  open,
  onClose,
  initialSummary,
}: PostReactionsModalProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [activeTab, setActiveTab] = useState<ReactionTab>("ALL");
  const [messagingUserId, setMessagingUserId] = useState<number | null>(null);

  const reactionsQuery = useInfiniteQuery({
    queryKey: ["posts", "reactions", postId, activeTab],
    queryFn: async ({ pageParam }) =>
      (
        await ReactionApi.getPostReactions(postId, {
          cursor: pageParam,
          limit: 20,
          reactionType: activeTab === "ALL" ? undefined : activeTab,
        })
      ).data,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
    enabled: open,
    staleTime: 0,
  });

  useEffect(() => {
    if (reactionsQuery.isError) {
      toast.error(
        getErrorMessage(reactionsQuery.error, t("common.genericError")),
      );
    }
  }, [reactionsQuery.isError, reactionsQuery.error, t]);

  const pages = reactionsQuery.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const summary: ReactionSummary =
    pages[0]?.summary ?? initialSummary ?? emptyReactionSummary();
  const loading = reactionsQuery.isPending;
  const hasMore = Boolean(reactionsQuery.hasNextPage);
  const loadingMore = reactionsQuery.isFetchingNextPage;

  const handleTabChange = (tab: ReactionTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
  };

  const handleLoadMore = () => {
    if (!hasMore || loadingMore) return;
    reactionsQuery.fetchNextPage();
  };

  const handleMessage = async (userId: number) => {
    if (messagingUserId) return;

    try {
      setMessagingUserId(userId);
      const res = await chatApi.createDirectConversation(userId);
      const conversation = res.data;
      onClose();
      navigate(`/messages/${conversation.id}`);
    } catch (error: unknown) {
      console.error("Open chat failed:", error);
      toast.error(getErrorMessage(error, t("common.genericError")));
    } finally {
      setMessagingUserId(null);
    }
  };

  const totalCount = Object.values(summary).reduce(
    (acc, count) => acc + count,
    0,
  );

  const tabs: {
    key: ReactionTab;
    count: number;
    icon?: string;
    label?: string;
  }[] = [
    { key: "ALL", count: totalCount, label: t("pages.posts.reactionsAll") },
    ...REACTION_TYPES.filter((type) => summary[type] > 0).map((type) => ({
      key: type,
      count: summary[type],
      icon: REACTION_ICONS[type],
    })),
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("pages.posts.reactionsTitle")}
      hideFooter
      className="max-h-[min(80vh,640px)]"
    >
      <div className="-mt-4">
        <div className="border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-1 overflow-x-auto px-2 pt-2">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
                  activeTab === tab.key
                    ? "border-blue-600 text-blue-700"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                {tab.icon ? (
                  <img
                    src={tab.icon}
                    alt=""
                    className="h-4 w-4 object-contain"
                  />
                ) : (
                  <span>{tab.label}</span>
                )}
                <span className="text-xs font-semibold text-slate-500">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading && items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              {t("common.loading")}
            </p>
          ) : items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              {t("pages.posts.noReactions")}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item) => {
                const reactionIcon = REACTION_ICONS[item.reactionType];
                const isSelf = item.user.id === currentUserId;

                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <div className="relative shrink-0">
                      <MemberAvatarCard
                        userId={item.user.id}
                        name={item.user.fullName}
                        avatarUrl={item.user.profile?.avatarUrl}
                        tone={item.user.id}
                        className="size-10 data-[size=sm]:size-10 **:data-[slot=avatar-fallback]:text-sm"
                      />
                      {reactionIcon && (
                        <img
                          src={reactionIcon}
                          alt=""
                          className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border border-white dark:border-slate-900 bg-white object-contain"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.user.fullName}
                      </p>
                    </div>

                    {!isSelf && (
                      <button
                        type="button"
                        disabled={messagingUserId === item.user.id}
                        onClick={() => handleMessage(item.user.id)}
                        className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <MessageCircle size={14} />
                        {t("pages.posts.message")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {hasMore && (
            <div className="px-4 py-3">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="w-full rounded-lg py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60 dark:hover:bg-blue-900/20"
              >
                {loadingMore ? t("common.loading") : t("common.viewMore")}
              </button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default PostReactionsModal;
