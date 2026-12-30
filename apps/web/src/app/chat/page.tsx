"use client";

import React, { Suspense } from "react";
import { ChatWindow } from "@/features/chat-session/components/ChatWindow";
import { ProductAppShell } from "@/components/layout/ProductAppShell";
import { useAuth } from "@/core/hooks/useAuth";
import { useRouter, useSearchParams } from "next/navigation";

function ChatContent() {
  const searchParams = useSearchParams();
  const conversationId = searchParams.get("conversationId") || "";

  return <ChatWindow key={conversationId} initialConversationId={conversationId} />;
}

/**
 * ChatPage component providing the main chat interface within the workspace.
 *
 * @returns The rendered React element for the chat page.
 */
export default function ChatPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  React.useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) return null;

  return (
    <ProductAppShell>
      {/*
        Bound the page to the screen so the thread is the one scroller and the composer stays under it. The kit's frame
        only has a min height, so the sizes are the kit's own (@krizaka/ui 5.15.0): h-14 is the AppHeader root
        (packages/ui/src/app-header/app-header.tsx:13), 3.5rem + the safe area is the phone's bottom tab bar
        (packages/ui/src/rail-nav/rail-nav.tsx:22), which the frame's body already pads below the page (rail-nav.tsx:50).
        The e2e lines of chat-composer.spec.ts catch a drift.
      */}
      <main className="flex min-h-0 h-[calc(100dvh_-_3.5rem_-_(3.5rem_+_env(safe-area-inset-bottom)))] md:h-[calc(100dvh_-_3.5rem)] flex-col overflow-hidden bg-surface-0">
        <Suspense fallback={<output className="p-6 text-fg-muted text-sm animate-pulse">Loading chat...</output>}>
          <ChatContent />
        </Suspense>
      </main>
    </ProductAppShell>
  );
}
