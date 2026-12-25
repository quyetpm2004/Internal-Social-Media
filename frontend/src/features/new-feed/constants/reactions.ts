import type {
  ReactionSummary,
  ReactionType,
} from "@/features/new-feed/api/reaction.api";

export const REACTION_TYPES: ReactionType[] = [
  "LIKE",
  "LOVE",
  "HAHA",
  "WOW",
  "SAD",
  "ANGRY",
];

export const REACTION_ICONS: Record<ReactionType, string> = {
  LIKE: "/icons/like.png",
  LOVE: "/icons/love.png",
  HAHA: "/icons/haha.png",
  WOW: "/icons/wow.png",
  SAD: "/icons/sad.png",
  ANGRY: "/icons/angry.png",
};

export const emptyReactionSummary = (): ReactionSummary => ({
  LIKE: 0,
  LOVE: 0,
  HAHA: 0,
  WOW: 0,
  SAD: 0,
  ANGRY: 0,
});
