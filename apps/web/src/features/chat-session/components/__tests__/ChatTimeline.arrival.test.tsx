import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { textMessage, timeline } from "@/__tests__/helpers/chat-timeline";

jest.mock("@/core/context/LocaleContext", () => {
  const { translations } = jest.requireActual("@/core/context/translations");
  return { useTranslation: () => ({ t: translations.en, locale: "en" }) };
});
jest.mock("react-markdown", () => jest.requireActual("@/__tests__/helpers/plain-markdown"));

const HISTORY = Array.from({ length: 12 }, (_, i) => textMessage(`h${i}`, i % 2 === 0 ? "user" : "assistant"));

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
    rerender(timeline([...HISTORY, textMessage("new", "user", "Hello")]));
    expect(arriving(container)).toHaveLength(1);
    expect(arriving(container)[0]).toHaveTextContent("Hello");
  });

  it("an answer that streams arrives once: its text grows in the same element", () => {
    const { container, rerender } = render(timeline(HISTORY));
    rerender(timeline([...HISTORY, textMessage("answer", "assistant", "One")], { isGenerating: true }));
    const first = arriving(container)[0]?.querySelector("[data-kz-arrive]");
    rerender(timeline([...HISTORY, textMessage("answer", "assistant", "One two")], { isGenerating: true }));
    expect(screen.getByText("One two")).toBeInTheDocument();
    expect(arriving(container)[0]?.querySelector("[data-kz-arrive]")).toBe(first);
  });

  it("another conversation opens with its own history at once", () => {
    const { container, rerender } = render(timeline(HISTORY));
    rerender(timeline([textMessage("other-1"), textMessage("other-2", "assistant")], { conversationId: "c2" }));
    expect(articles(container)).toHaveLength(2);
    expect(arriving(container)).toHaveLength(0);
  });
});
