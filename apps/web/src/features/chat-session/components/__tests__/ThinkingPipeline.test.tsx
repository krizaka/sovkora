import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { translations } from "@/core/context/translations";
import type { ChatPipelineSchema } from "@/core/types/pipeline.types";
import { ThinkingPipeline } from "@/features/chat-session/components/ThinkingPipeline";

const SCHEMA: ChatPipelineSchema = {
  pipelineId: "demo",
  coreInterceptorIds: ["AuthInterceptor", "SemanticRouterInterceptor"],
  dynamicInterceptorIds: [],
  estimatedLatencyMs: 0,
};

const t = translations.en;
const pipeline = (done: string[], chatPipeline: ChatPipelineSchema | null = SCHEMA) => (
  <ThinkingPipeline t={t} chatPipeline={chatPipeline} completedStageIds={done} />
);

describe("ThinkingPipeline — waiting for an answer (krizaka-internal#8355)", () => {
  it("without a pipeline it shows the library's typing indicator, announced with its words", () => {
    const { container } = render(pipeline([], null));
    expect(screen.getByRole("status")).toHaveTextContent(t.chat.typing);
    expect(container.innerHTML).not.toContain("animate-bounce");
  });

  it("the dots keep the product's colour: the token the library paints them with is the accent here", () => {
    render(pipeline([], null));
    const indicator = screen.getByRole("status");
    expect(indicator).toHaveClass("[--kz-text-secondary:var(--kz-accent)]");
    // The dots still read that token (bg-fg-secondary is var(--kz-text-secondary) in @krizaka/tailwind).
    expect(indicator.querySelectorAll(".bg-fg-secondary")).toHaveLength(3);
  });

  it("a stage change arrives as a new element, with the library's motion", () => {
    const { container, rerender } = render(pipeline([]));
    const first = container.querySelector("[data-kz-arrive]");
    expect(first).not.toBeNull();
    rerender(pipeline(["AuthInterceptor"]));
    const second = container.querySelector("[data-kz-arrive]");
    expect(container.querySelectorAll("[data-kz-arrive]")).toHaveLength(1);
    expect(second).not.toBe(first);
    expect(second).toHaveTextContent("Semantic Router");
  });
});
