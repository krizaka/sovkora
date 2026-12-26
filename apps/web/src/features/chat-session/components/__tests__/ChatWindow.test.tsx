import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { textMessage } from "@/__tests__/helpers/chat-timeline";
import { arrivals, mockMotionAllowed } from "@/__tests__/helpers/reduced-motion";
import type { ChatMessage } from "@/core/types/chat.types";
import { ChatWindow } from "@/features/chat-session/components/ChatWindow";

jest.mock("@/core/context/LocaleContext", () => {
  const { translations } = jest.requireActual("@/core/context/translations");
  return { useTranslation: () => ({ t: translations.en, locale: "en" }) };
});
jest.mock("react-markdown", () => jest.requireActual("@/__tests__/helpers/plain-markdown"));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
// Only the conversation is under test: the list, the header and the composer have their own.
jest.mock("@/features/chat-session/components/ThreadList", () => ({ ThreadList: () => null }));
jest.mock("@/features/chat-session/components/ChatHeader", () => ({ ChatHeader: () => null }));
jest.mock("@/features/chat-session/components/ChatDrawer", () => ({ ChatDrawer: () => null }));
jest.mock("@/features/chat-session/components/ChatInputBar", () => ({ ChatInputBar: () => null }));
jest.mock("@/features/chat-session/hooks/useComposerStudios", () => ({ useComposerStudios: () => [] }));
jest.mock("@/features/chat-session/hooks/useChatThreadActions", () => ({ useChatThreadActions: () => ({}) }));
jest.mock("@/features/chat-session/hooks/useChatActions", () => ({
  useChatActions: () => ({ nodeMutation: { isPending: false } }),
}));

let open: { id: string; messages: ChatMessage[] };
jest.mock("@/core/context/JobStreamContext", () => ({ useJobStream: () => ({ activeConversationId: open.id }) }));
jest.mock("@/features/chat-session/hooks/useChatStream", () => ({
  useChatStream: () => ({ messages: open.messages, isLoadingMessages: false, isSending: false, isGenerating: false }),
}));

const scrolls = jest.fn();
const window = () => <ChatWindow initialConversationId="" />;

describe("ChatWindow: from one conversation to another (krizaka-internal#8355)", () => {
  beforeEach(() => {
    mockMotionAllowed();
    Object.assign(HTMLElement.prototype, { scrollIntoView: scrolls });
  });
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });

  it("each opens at its end with its history in place; only a message that comes afterwards arrives", () => {
    open = { id: "c1", messages: [textMessage("a1"), textMessage("a2", "assistant")] };
    const { container, rerender } = render(window());
    expect(arrivals(container)).toHaveLength(0);

    open = { id: "c1", messages: [...open.messages, textMessage("a3")] };
    rerender(window());
    expect(arrivals(container)).toHaveLength(1);

    open = { id: "c2", messages: [textMessage("b1"), textMessage("b2", "assistant")] };
    rerender(window());
    expect(screen.getByText("Message b2")).toBeInTheDocument();
    expect(arrivals(container)).toHaveLength(0);

    expect(scrolls.mock.calls).toEqual([[{ behavior: "auto" }], [{ behavior: "smooth" }], [{ behavior: "auto" }]]);
  });
});
