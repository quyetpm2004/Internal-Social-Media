import { createContext, useContext } from "react";
import type { MessengerContextValue } from "@/features/chat/context/MessengerContext";

export const MessengerContext = createContext<MessengerContextValue | null>(
  null,
);

export const useMessenger = () => {
  const ctx = useContext(MessengerContext);
  if (!ctx) {
    throw new Error("useMessenger must be used within MessengerProvider");
  }
  return ctx;
};
