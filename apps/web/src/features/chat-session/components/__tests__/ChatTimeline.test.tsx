import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { textMessage, timeline } from "@/__tests__/helpers/chat-timeline";

jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({
    t: {
      chat: {
        loadingMessages: "Loading messages...",
        noActiveConversation: "No active conversation",
        ai: "AI",
        typing: "Typing...",
        connectionError: "Connection error",
        you: "You",
        copyMessage: "Copy",
        copiedMessage: "Copied",
      },
    },
    locale: "en",
  }),
}));

jest.mock("@/features/chat-session/components/ChatMessage", () => ({
  ChatMessage: ({ message }: { message: { id: string; content: string } }) => (
    <div data-testid={`msg-${message.id}`}>{message.content}</div>
  ),
}));

describe("ChatTimeline", () => {
  it("shows loading state when isLoadingMessages is true", () => {
    render(timeline([], { isLoadingMessages: true }));
    expect(screen.getByText("Loading messages...")).toBeInTheDocument();
  });

  it("shows empty state when messages is empty", () => {
    render(timeline([]));
    expect(screen.getByText("No active conversation")).toBeInTheDocument();
  });

  it("renders messages when provided", () => {
    const messages = [textMessage("1", "user", "Hello"), textMessage("2", "assistant", "Hi there")];
    render(timeline(messages));
    expect(screen.getByTestId("msg-1")).toBeInTheDocument();
    expect(screen.getByTestId("msg-2")).toBeInTheDocument();
  });

  it("shows typing indicator when isGenerating", () => {
    const messages = [textMessage("1", "user", "Hello")];
    render(timeline(messages, { isGenerating: true }));
    expect(screen.getByText("AI")).toBeInTheDocument();
  });

  it("shows typing indicator when isImagePending", () => {
    const messages = [textMessage("1", "user", "Gen img")];
    render(timeline(messages, { isImagePending: true }));
    expect(screen.getByText("AI")).toBeInTheDocument();
  });

  it("shows typing indicator when isSpeechPending", () => {
    const messages = [textMessage("1", "user", "Speak")];
    render(timeline(messages, { isSpeechPending: true }));
    expect(screen.getByText("AI")).toBeInTheDocument();
  });

  it("shows error message when error is present", () => {
    const messages = [textMessage("1", "user", "Test")];
    render(timeline(messages, { error: new Error("timeout") }));
    expect(screen.getByText("Connection error")).toBeInTheDocument();
  });

  it("does not show error when error is null", () => {
    const messages = [textMessage("1", "user", "Test")];
    render(timeline(messages));
    expect(screen.queryByText("Connection error")).not.toBeInTheDocument();
  });
});
