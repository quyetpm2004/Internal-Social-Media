import type { ReactionSummary } from "@/features/new-feed/api/reaction.api";
import {
  REACTION_ICONS,
  REACTION_TYPES,
} from "@/features/new-feed/constants/reactions";

type ReactionSummaryIconsProps = {
  summary: ReactionSummary;
};

const ReactionSummaryIcons = ({ summary }: ReactionSummaryIconsProps) => {
  const topReactions = REACTION_TYPES.filter((type) => summary[type] > 0)
    .sort((a, b) => summary[b] - summary[a])
    .slice(0, 3);

  if (topReactions.length === 0) return null;

  return (
    <div className="flex items-center">
      {topReactions.map((type, index) => (
        <span
          key={type}
          className="relative flex h-5 w-5 items-center justify-center rounded-full border-2 border-white dark:border-slate-900 bg-white dark:bg-slate-900"
          style={{
            marginLeft: index === 0 ? 0 : -6,
            zIndex: topReactions.length - index,
          }}
        >
          <img
            src={REACTION_ICONS[type]}
            alt={type}
            className="h-[18px] w-[18px] object-contain"
          />
        </span>
      ))}
    </div>
  );
};

export default ReactionSummaryIcons;
