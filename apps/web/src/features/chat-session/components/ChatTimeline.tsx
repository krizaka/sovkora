import React from "react";
import { ChatMessage as ChatMessageType } from "@/core/types/chat.types";
import { ChatMessage } from "./ChatMessage";
import { ToolMetricsCard, parseToolMetrics } from "./ToolMetricsCard";
import { ThinkingPipeline } from "./ThinkingPipeline";
import { useTranslation } from "@/core/context/LocaleContext";
import type { ChatPipelineSchema } from "@/core/types/pipeline.types";

interface Props {
  /** The open conversation: another one opens with its own history, at once. */
  conversationId: string;
  messages: ChatMessageType[];
  isLoadingMessages: boolean;
  isGenerating: boolean;
  isImagePending: boolean;
  isSpeechPending: boolean;
  error: Error | null;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  chatPipeline?: ChatPipelineSchema | null;
  completedStageIds?: readonly string[];
}

/**
 * The messages of one conversation. What is there when it opens is history, shown at once; a message that comes
 * afterwards arrives, once. Mounted per conversation, only when there is something to show.
 */
const Messages: React.FC<Pick<Props, "messages" | "isGenerating">> = ({ messages, isGenerating }) => {
  const { t } = useTranslation();
  const [history] = React.useState<ReadonlySet<string>>(() => new Set(messages.map((msg) => msg.id)));

  return messages.map((msg, idx) => {
    const toolPayload = msg.content ? parseToolMetrics(msg.content) : null;
    return (
      <React.Fragment key={msg.id}>
        <ChatMessage
          message={msg}
          arrives={!history.has(msg.id)}
          streaming={isGenerating && idx === messages.length - 1}
        />
        {toolPayload && <ToolMetricsCard payload={toolPayload} label={t.chat.toolMetrics} />}
      </React.Fragment>
    );
  });
};

export const ChatTimeline: React.FC<Props> = ({
  conversationId,
  messages,
  isLoadingMessages,
  isGenerating,
  isImagePending,
  isSpeechPending,
  error,
  messagesEndRef,
  chatPipeline,
  completedStageIds,
}) => {
  const { t } = useTranslation();

  if (isLoadingMessages) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="text-fg-muted text-[13px] animate-pulse">{t.chat.loadingMessages}</span>
      </div>
    );
  }

  if (!messages || messages.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-fg-muted text-[13px]">
        {t.chat.noActiveConversation}
      </div>
    );
  }

  return (
    <>
      <Messages key={conversationId} messages={messages} isGenerating={isGenerating} />
      {(isGenerating || isImagePending || isSpeechPending) && (
        <ThinkingPipeline t={t} chatPipeline={chatPipeline} completedStageIds={completedStageIds} />
      )}
      <div ref={messagesEndRef} />
      {error && (
        <div className="p-4 bg-danger/5 text-danger rounded-xl text-[13px] border border-danger/20">
          {t.chat.connectionError}
        </div>
      )}
    </>
  );
};
