import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { ChatTimeline } from "@/features/chat-session/components/ChatTimeline";
import type { ChatMessage } from "@/core/types/chat.types";
import { arrivals, restsUnderReducedMotion } from "@/__tests__/helpers/reduced-motion";

jest.mock("@/core/context/LocaleContext", () => {
  const { translations } = jest.requireActual("@/core/context/translations");
  return { useTranslation: () => ({ t: translations.en, locale: "en" }) };
});
jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <p>{children}</p>,
}));
jest.mock("remark-gfm", () => ({ __esModule: true, default: () => undefined }));

const message = (id: string, role: "user" | "assistant" = "user", content = `Message ${id}`): ChatMessage => ({
  id,
  role,
  content,
  kind: "text",
  timestamp: new Date("2026-12-01T10:00:00Z").getTime(),
});

const HISTORY = Array.from({ length: 12 }, (_, i) => message(`h${i}`, i % 2 === 0 ? "user" : "assistant"));

const timeline = (messages: ChatMessage[], over: Partial<React.ComponentProps<typeof ChatTimeline>> = {}) => (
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

const articles = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>("article")];
const arriving = (container: HTMLElement) =>
  articles(container).filter((article) => article.querySelector("[data-kz-arrive]") !== null);

describe("ChatTimeline — a conversation opens without replaying its history (krizaka-internal#8355)", () => {
  it("shows every past message at once: none arrives, none is hidden, moved or delayed", () => {
    const { container } = render(timeline(HISTORY));
    expect(articles(container)).toHaveLength(12);
    expect(container.querySelectorAll("[data-kz-arrive], [data-reveal]")).toHaveLength(0);
    for (const article of articles(container)) {
      expect(article).not.toHaveAttribute("style");
    }
  });

  it("does the same when the history is read after the screen is there", () => {
    const { container, rerender } = render(timeline([], { isLoadingMessages: true }));
    rerender(timeline(HISTORY));
    expect(articles(container)).toHaveLength(12);
    expect(arriving(container)).toHaveLength(0);
  });

  it("a message sent now arrives, and it alone", () => {
    const { container, rerender } = render(timeline(HISTORY));
    rerender(timeline([...HISTORY, message("new", "user", "Hello")]));
    expect(arriving(container)).toHaveLength(1);
    expect(arriving(container)[0]).toHaveTextContent("Hello");
  });

  it("an answer that streams arrives once: its text grows in the same element", () => {
    const { container, rerender } = render(timeline(HISTORY));
    rerender(timeline([...HISTORY, message("answer", "assistant", "One")], { isGenerating: true }));
    const first = arriving(container)[0]?.querySelector("[data-kz-arrive]");
    rerender(timeline([...HISTORY, message("answer", "assistant", "One two")], { isGenerating: true }));
    expect(screen.getByText("One two")).toBeInTheDocument();
    expect(arriving(container)[0]?.querySelector("[data-kz-arrive]")).toBe(first);
  });

  it("another conversation opens with its own history at once", () => {
    const { container, rerender } = render(timeline(HISTORY));
    rerender(timeline([message("other-1"), message("other-2", "assistant")], { conversationId: "c2" }));
    expect(articles(container)).toHaveLength(2);
    expect(arriving(container)).toHaveLength(0);
  });

  it("under reduced motion a new message and a new stage are in their final state at once", () => {
    const waiting = {
      isGenerating: true,
      chatPipeline: {
        pipelineId: "demo",
        coreInterceptorIds: ["AuthInterceptor", "SemanticRouterInterceptor"],
        dynamicInterceptorIds: [],
        estimatedLatencyMs: 0,
      },
    };
    const { container, rerender } = render(timeline(HISTORY, waiting));
    rerender(timeline([...HISTORY, message("new")], { ...waiting, completedStageIds: ["AuthInterceptor"] }));
    expect(arrivals(container)).toHaveLength(2);
    expect(arrivals(container).every(restsUnderReducedMotion)).toBe(true);
    // No other animation that would not ask first (`motion-safe:` is the one allowed).
    expect(container.querySelector('[class^="animate-"], [class*=" animate-"]')).toBeNull();
  });
});
