import { useEffect, useRef, useState } from "react";
import type {
  ReactionSummary,
  ReactionType,
} from "@/features/new-feed/api/reaction.api";
import { emptyReactionSummary } from "@/features/new-feed/constants/reactions";

export type ReactionState = {
  currentReaction: ReactionType | null;
  reactionCount: number;
  reactionSummary: ReactionSummary;
};

export type ReactionResult = {
  currentReaction: ReactionType | null;
  reactionCount: number;
  reactionSummary?: Partial<ReactionSummary> | null;
};

type UseOptimisticReactionOptions = {
  initialReaction: ReactionType | null;
  initialCount: number;
  initialSummary?: ReactionSummary;
  request: (reactionType: ReactionType) => Promise<ReactionResult>;
  onError?: (error: unknown) => void;
};

export const applyReaction = (
  state: ReactionState,
  reactionType: ReactionType,
): ReactionState => {
  const summary = { ...state.reactionSummary };
  const previous = state.currentReaction;

  if (previous) {
    summary[previous] = Math.max(0, summary[previous] - 1);
  }

  if (previous === reactionType) {
    return {
      currentReaction: null,
      reactionCount: Math.max(0, state.reactionCount - 1),
      reactionSummary: summary,
    };
  }

  summary[reactionType] += 1;

  return {
    currentReaction: reactionType,
    reactionCount: previous ? state.reactionCount : state.reactionCount + 1,
    reactionSummary: summary,
  };
};

export function useOptimisticReaction({
  initialReaction,
  initialCount,
  initialSummary,
  request,
  onError,
}: UseOptimisticReactionOptions) {
  const [state, setState] = useState<ReactionState>(() => ({
    currentReaction: initialReaction,
    reactionCount: initialCount,
    reactionSummary: initialSummary ?? emptyReactionSummary(),
  }));
  const pendingRef = useRef(false);

  useEffect(() => {
    setState({
      currentReaction: initialReaction,
      reactionCount: initialCount,
      reactionSummary: initialSummary ?? emptyReactionSummary(),
    });
  }, [initialReaction, initialCount, initialSummary]);

  const react = async (reactionType: ReactionType) => {
    if (pendingRef.current) return;
    pendingRef.current = true;

    const snapshot = state;
    setState(applyReaction(snapshot, reactionType));

    try {
      const result = await request(reactionType);
      setState((prev) => ({
        currentReaction: result.currentReaction,
        reactionCount: result.reactionCount,
        reactionSummary: result.reactionSummary
          ? { ...emptyReactionSummary(), ...result.reactionSummary }
          : prev.reactionSummary,
      }));
    } catch (error: unknown) {
      setState(snapshot);
      onError?.(error);
    } finally {
      pendingRef.current = false;
    }
  };

  return { ...state, react };
}
