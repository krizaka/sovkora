import fs from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { ChatTimeline } from "@/features/chat-session/components/ChatTimeline";
import { RunOutputs } from "@/features/studio/components/RunOutputs";
import type { ChatMessage } from "@/core/types/chat.types";

jest.mock("@/core/context/LocaleContext", () => {
  const { translations } = jest.requireActual("@/core/context/translations");
  return { useTranslation: () => ({ t: translations.en, locale: "en" }) };
});
jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <p>{children}</p>,
}));
jest.mock("remark-gfm", () => ({ __esModule: true, default: () => undefined }));

/** The stylesheet the app loads, with the rules that hold under `prefers-reduced-motion: reduce`. */
const motionCss = fs.readFileSync(path.join(path.dirname(require.resolve("@krizaka/ui/motion")), "motion.css"), "utf8");

function restRules(): CSSStyleRule[] {
  const style = document.createElement("style");
  style.textContent = motionCss;
  document.head.append(style);
  const rules = [...(style.sheet?.cssRules ?? [])]
    .filter(
      (rule): rule is CSSMediaRule =>
        "media" in rule && /reduced-motion:\s*reduce/.test((rule as CSSMediaRule).media.mediaText),
    )
    .flatMap((rule) => [...rule.cssRules] as CSSStyleRule[]);
  style.remove();
  return rules;
}

/** Is this element's animation switched off by the library under reduced motion? */
const rests = (element: Element) =>
  restRules().some(
    (rule) =>
      rule.style?.getPropertyValue("animation") === "none" &&
      rule.selectorText
        .split(/,(?![^(]*\))/)
        .some((selector) => !selector.includes(":has") && element.matches(selector)),
  );

/** Everything that moves in a screen: the library's arrival, or a Tailwind animation that does not ask first. */
const moving = (container: HTMLElement) => [...container.querySelectorAll("[data-kz-arrive]")];
const unguarded = (container: HTMLElement) =>
  [...container.querySelectorAll("[class]")].filter((element) =>
    [...element.classList].some((name) => name.startsWith("animate-")),
  );

const message = (id: string): ChatMessage => ({ id, role: "user", content: id, kind: "text", timestamp: 0 });

const timeline = (messages: ChatMessage[], stages: string[]) => (
  <ChatTimeline
    conversationId="c1"
    messages={messages}
    isLoadingMessages={false}
    isGenerating
    isImagePending={false}
    isSpeechPending={false}
    error={null}
    messagesEndRef={{ current: null }}
    chatPipeline={{
      pipelineId: "demo",
      coreInterceptorIds: ["AuthInterceptor", "SemanticRouterInterceptor"],
      dynamicInterceptorIds: [],
      estimatedLatencyMs: 0,
    }}
    completedStageIds={stages}
  />
);

describe("prefers-reduced-motion — each screen shows its final state at once (krizaka-internal#8355)", () => {
  it("the conversation: a new message and a new stage", () => {
    const { container, rerender } = render(timeline([message("old")], []));
    rerender(timeline([message("old"), message("new")], ["AuthInterceptor"]));
    expect(moving(container)).toHaveLength(2);
    expect(moving(container).every(rests)).toBe(true);
    expect(unguarded(container)).toHaveLength(0);
  });

  it("the run: a result that arrives", () => {
    const { container, rerender } = render(<RunOutputs outputs={[]} />);
    rerender(<RunOutputs outputs={[{ key: "seed", label: "Seed", type: "TEXT", value: "20261103" }]} />);
    expect(moving(container)).toHaveLength(1);
    expect(moving(container).every(rests)).toBe(true);
    expect(unguarded(container)).toHaveLength(0);
  });
});
