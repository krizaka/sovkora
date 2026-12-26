import type { ChatMessage } from "@/core/types/chat.types";
import { ChatTimeline } from "@/features/chat-session/components/ChatTimeline";

/** A text message whose words are its id, unless others are given. */
export const textMessage = (
  id: string,
  role: "user" | "assistant" = "user",
  content = `Message ${id}`,
): ChatMessage => ({
  id,
  role,
  content,
  kind: "text",
  timestamp: new Date("2026-12-01T10:00:00Z").getTime(),
});

/** The timeline of one conversation at rest; `over` says what differs. */
export const timeline = (messages: ChatMessage[], over: Partial<React.ComponentProps<typeof ChatTimeline>> = {}) => (
  <ChatTimeline
    conversationId="c1"
    messages={messages}
    isLoadingMessages={false}
    isGenerating={false}
    isImagePending={false}
    isSpeechPending={false}
    error={null}
    messagesEndRef={{ current: null }}
    {...over}
  />
);
