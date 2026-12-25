import { ThumbsUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReactionType } from "@/features/new-feed/api/reaction.api";
import {
  REACTION_ICONS,
  REACTION_TYPES,
} from "@/features/new-feed/constants/reactions";

type ReactionPickerProps = {
  currentReaction: ReactionType | null;
  count: number;
  onReact: (reactionType: ReactionType) => void;
  variant?: "post" | "comment";
};

export default function ReactionPicker({
  currentReaction,
  count,
  onReact,
  variant = "post",
}: ReactionPickerProps) {
  const { t } = useTranslation();
  const isPost = variant === "post";
  const currentLabel = currentReaction
    ? t(`pages.posts.reactionTypes.${currentReaction}`)
    : t("pages.posts.react");

  return (
    <div className="relative group">
      <div
        className={`absolute bottom-full left-0 hidden group-hover:block ${
          isPost ? "h-3 w-52" : "h-2 w-40"
        }`}
      />

      <div
        className={`absolute bottom-full left-0 z-20 hidden w-max rounded-full border border-slate-200 bg-white shadow-lg group-hover:flex dark:border-slate-700 dark:bg-slate-800 ${
          isPost ? "mb-2 gap-2 px-3 py-2" : "mb-1 gap-1 px-2 py-1"
        }`}
      >
        {REACTION_TYPES.map((type) => {
          const label = t(`pages.posts.reactionTypes.${type}`);
          return (
            <button
              key={type}
              type="button"
              onClick={() => onReact(type)}
              className="rounded-full p-2 transition-transform hover:scale-125 hover:bg-slate-100 dark:hover:bg-slate-700"
              title={label}
              aria-label={label}
            >
              <img
                src={REACTION_ICONS[type]}
                alt=""
                className="h-6 w-6 shrink-0 object-contain"
              />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onReact(currentReaction ?? "LIKE")}
        aria-label={currentLabel}
        aria-pressed={Boolean(currentReaction)}
        className={`flex items-center gap-2 transition-colors ${
          currentReaction
            ? "text-slate-700 dark:text-slate-200"
            : "text-slate-500 hover:text-blue-700"
        }`}
      >
        {currentReaction ? (
          <img
            src={REACTION_ICONS[currentReaction]}
            alt=""
            className={`shrink-0 object-contain ${
              isPost ? "h-5 w-5" : "h-6 w-6"
            }`}
          />
        ) : (
          <ThumbsUp size={18} />
        )}

        {count > 0 && <span className="text-xs font-semibold">{count}</span>}
      </button>
    </div>
  );
}
