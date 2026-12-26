import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { arrivals } from "@/__tests__/helpers/reduced-motion";
import { RunScreen } from "@/features/studio/components/RunScreen";

jest.mock("@/core/context/LocaleContext", () => {
  const { translations } = jest.requireActual("@/core/context/translations");
  return { useTranslation: () => ({ t: translations.en, locale: "en" }) };
});
jest.mock("@/core/context/JobStreamContext", () => ({
  useJobStream: () => ({ jobs: [], jobProgress: { "job-1": 30 }, refreshJobs: jest.fn() }),
}));
jest.mock("@/components/mascot/birdFor", () => ({ birdFor: () => "owl" }));
jest.mock("@krizaka/ui/mascots", () => ({ Mascot: () => <span /> }));
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
jest.mock("@/services/studio.api", () => ({ StudioApi: {} }));
jest.mock("@/features/studio/hooks/useStudioDetail", () => ({
  useStudioDetail: () => ({ studio: { label: "Video generation" } }),
}));

const step = (stepId: string, status: string, ordinal = 0, extra: Record<string, unknown> = {}) => ({
  stepId,
  ordinal,
  status,
  jobId: status === "RUNNING" ? "job-1" : null,
  error: null,
  ...extra,
});
let steps: ReturnType<typeof step>[] = [];
let shown: { id: string; outputs: { key: string; label: string; type: string; value: string }[] };
beforeEach(() => {
  shown = { id: "r1", outputs: [] };
});
jest.mock("@/features/studio/hooks/useStudioRun", () => ({
  useStudioRun: () => ({
    run: {
      ...shown,
      studioKey: "video-generation",
      status: "RUNNING",
      blueprintVersion: "1.5.0",
      startedAt: "2026-10-15T23:29:00Z",
      errorMessage: null,
      steps,
    },
    isLoading: false,
    hasError: false,
    reload: jest.fn(),
  }),
}));

describe("RunScreen — one progress bar", () => {
  it("a single-step run shows the step's live progress only, not a second empty bar", () => {
    steps = [step("video", "RUNNING")];
    render(<RunScreen runId="r1" />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
  });

  it("a multi-step run keeps one bar (the running step's) and says which step it is on in words", () => {
    steps = [step("image", "SUCCEEDED"), step("video", "RUNNING"), step("sound", "PENDING")];
    render(<RunScreen runId="r1" />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByText("1 of 3 steps")).toBeInTheDocument();
  });
});

describe("RunScreen — what is happening now (orazaka-web-client#85)", () => {
  it("says it is waiting for a machine until the executor reports", () => {
    steps = [step("video", "RUNNING", 0, { startedAt: new Date(Date.now() - 5000).toISOString() })];
    render(<RunScreen runId="r1" />);
    expect(screen.getByText("Waiting for a machine")).toBeInTheDocument();
  });

  it("gives no time left when too few runs finished, and says why instead of inventing one", () => {
    steps = [
      step("video", "RUNNING", 0, {
        startedAt: new Date(Date.now() - 5000).toISOString(),
        estimateMs: 60000,
        estimateSamples: 1,
      }),
    ];
    render(<RunScreen runId="r1" />);
    expect(screen.getByText(/No estimate yet/)).toBeInTheDocument();
  });

  it("shows the measured time left with what it rests on", () => {
    steps = [
      step("video", "RUNNING", 0, {
        startedAt: new Date(Date.now() - 10000).toISOString(),
        estimateMs: 120000,
        estimateSamples: 12,
      }),
    ];
    render(<RunScreen runId="r1" />);
    expect(screen.getByText(/Median of your last 12 similar runs/)).toBeInTheDocument();
    expect(screen.getByText(/left/)).toBeInTheDocument();
  });

  it("offers a confirmed cancel", () => {
    steps = [step("video", "RUNNING")];
    render(<RunScreen runId="r1" />);
    expect(screen.getByRole("button", { name: "Cancel the run" })).toBeInTheDocument();
  });
});

describe("RunScreen — the text keeps its width on a phone (krizaka-internal#3834)", () => {
  it("the text column takes the width and may shrink, and the card stacks below sm", () => {
    steps = [step("video", "RUNNING")];
    render(<RunScreen runId="r1" />);
    const column = screen.getByRole("heading", { level: 1 }).parentElement;
    expect(column).toHaveClass("min-w-0", "w-full", "sm:flex-1");
    expect(column?.parentElement).toHaveClass("flex-col", "sm:flex-row");
  });
});

describe("RunScreen — another run opens with its own results (krizaka-internal#8355)", () => {
  const text = (key: string) => ({ key, label: key, type: "TEXT", value: `Value of ${key}` });

  it("shows them at once, where a result that comes to the run on screen arrives", () => {
    shown = { id: "r1", outputs: [text("title")] };
    const { container, rerender } = render(<RunScreen runId="r1" />);
    shown = { id: "r1", outputs: [text("title"), text("summary")] };
    rerender(<RunScreen runId="r1" />);
    expect(arrivals(container)).toHaveLength(1);

    shown = { id: "r2", outputs: [text("script"), text("cover")] };
    rerender(<RunScreen runId="r2" />);
    expect(screen.getByText("Value of cover")).toBeInTheDocument();
    expect(arrivals(container)).toHaveLength(0);
  });
});
