import { act, render, screen } from "@testing-library/react";
import { arrivals, mockReducedMotion, restsUnderReducedMotion } from "@/__tests__/helpers/reduced-motion";
import type { ChatMessage } from "@/core/types/chat.types";
import { ChatTimeline } from "@/features/chat-session/components/ChatTimeline";
import { RunOutputs } from "@/features/studio/components/RunOutputs";
import { RunsInProgress } from "@/features/studio/components/RunsInProgress";

jest.mock("@/core/context/LocaleContext", () => {
  const { translations } = jest.requireActual("@/core/context/translations");
  return { useTranslation: () => ({ t: translations.en, locale: "en" }) };
});
jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <p>{children}</p>,
}));
jest.mock("remark-gfm", () => ({ __esModule: true, default: () => undefined }));
const fetchRuns = jest.fn();
jest.mock("@/services/studio.api", () => ({ StudioApi: { fetchRuns: () => fetchRuns() } }));

/** An animation of its own that does not ask first (`motion-safe:` is the one allowed). */
const UNGUARDED = '[class^="animate-"], [class*=" animate-"]';

const message = (id: string): ChatMessage => ({ id, role: "user", content: id, kind: "text", timestamp: 0 });
const PIPELINE = {
  pipelineId: "demo",
  coreInterceptorIds: ["AuthInterceptor", "SemanticRouterInterceptor"],
  dynamicInterceptorIds: [],
  estimatedLatencyMs: 0,
};
const conversation = (messages: ChatMessage[], stages: string[]) => (
  <ChatTimeline
    conversationId="c1"
    messages={messages}
    isLoadingMessages={false}
    isGenerating
    isImagePending={false}
    isSpeechPending={false}
    error={null}
    messagesEndRef={{ current: null }}
    chatPipeline={PIPELINE}
    completedStageIds={stages}
  />
);
const run = (id: string, status: string) => ({ id, studioKey: "podcast", status, startedAt: "2026-12-01T10:00:00Z" });

describe("prefers-reduced-motion (krizaka-internal#8355)", () => {
  /** jsdom plays nothing: what a screen asks to play is written down. */
  const animate = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    mockReducedMotion();
    Object.assign(HTMLElement.prototype, { animate });
  });
  afterEach(() => {
    jest.useRealTimers();
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  it("each screen shows its final state at once: the conversation, the results, the runs in progress", async () => {
    // A message is sent and a stage ends.
    const chat = render(conversation([message("old")], []));
    chat.rerender(conversation([message("old"), message("new")], ["AuthInterceptor"]));
    expect(arrivals(chat.container)).toHaveLength(2);

    // A result comes.
    const results = render(<RunOutputs outputs={[]} />);
    results.rerender(<RunOutputs outputs={[{ key: "seed", label: "Seed", type: "TEXT", value: "20261103" }]} />);
    expect(arrivals(results.container)).toHaveLength(1);

    // A run ends between two reads.
    fetchRuns.mockResolvedValue([run("r1", "RUNNING"), run("r2", "RUNNING")]);
    const runs = render(<RunsInProgress />);
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    fetchRuns.mockResolvedValue([run("r1", "SUCCEEDED"), run("r2", "RUNNING")]);
    await act(() => jest.advanceTimersByTimeAsync(5000));
    expect(runs.container.querySelectorAll("li")).toHaveLength(1);

    for (const { container } of [chat, results, runs]) {
      expect(arrivals(container).every(restsUnderReducedMotion)).toBe(true);
      expect(container.querySelector(UNGUARDED)).toBeNull();
    }
    expect(animate).not.toHaveBeenCalled();
  });
});
