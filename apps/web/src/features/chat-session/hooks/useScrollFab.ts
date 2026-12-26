"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/core/utils/reduced-motion";

/** A glide to the end, or the end at once for a reader who asks for less motion. */
const glide = (): ScrollBehavior => (prefersReducedMotion() ? "auto" : "smooth");

/**
 * Manages the chat scroll viewport: auto-scrolls to the latest message and exposes a
 * "scroll to bottom" FAB when the user has scrolled away from the bottom. A conversation opens at its end at once.
 *
 * @param conversationId - The open conversation.
 * @param deps - Reactive values that should re-trigger auto-scroll (messages, pending flags).
 * @returns Refs for the scroll container + end anchor, FAB visibility, and handlers.
 */
export function useScrollFab(conversationId: string, deps: readonly unknown[]) {
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  /** The conversation whose end was already reached: its history is not scrolled through, only what comes after. */
  const openedRef = useRef<string | null>(null);
  const [showScrollFab, setShowScrollFab] = useState(false);

  useEffect(() => {
    const end = messagesEndRef.current;
    end?.scrollIntoView({ behavior: openedRef.current === conversationId ? glide() : "auto" });
    openedRef.current = end && conversationId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, ...deps]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollFab(distanceFromBottom > 200);
  }, []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: glide() });
    setShowScrollFab(false);
  }, []);

  return {
    messagesEndRef,
    scrollContainerRef,
    showScrollFab,
    handleScroll,
    scrollToBottom,
  };
}
