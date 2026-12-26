import "@testing-library/jest-dom";
import { act, render, screen, waitFor } from "@testing-library/react";
import { RunsInProgress } from "@/features/studio/components/RunsInProgress";
import { mockMotionAllowed, mockReducedMotion } from "@/features/landing/utils/reduced-motion.testkit";

jest.mock("@/core/context/LocaleContext", () => {
  const { translations } = jest.requireActual("@/core/context/translations");
  return { useTranslation: () => ({ t: translations.en, locale: "en" }) };
});
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
const fetchRuns = jest.fn();
jest.mock("@/services/studio.api", () => ({ StudioApi: { fetchRuns: () => fetchRuns() } }));

const run = (id: string, status: string) => ({
  id,
  studioKey: "video-generation",
  status,
  startedAt: "2026-10-16T10:00:00Z",
  steps: [],
  outputs: [],
});

describe("RunsInProgress — the way back to a run you left", () => {
  it("lists the runs still going, each linking to its page, and only those", async () => {
    fetchRuns.mockResolvedValue([
      run("r1", "RUNNING"),
      run("r2", "SUCCEEDED"),
      run("r3", "AWAITING_INPUT"),
      run("r4", "CANCELLED"),
    ]);
    render(<RunsInProgress />);
    await waitFor(() => expect(screen.getAllByRole("link")).toHaveLength(2));
    const links = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(links).toEqual(["/studios/runs/r1", "/studios/runs/r3"]);
  });

  it("renders nothing when nothing runs", async () => {
    fetchRuns.mockResolvedValue([run("r2", "SUCCEEDED")]);
    const { container } = render(<RunsInProgress />);
    await waitFor(() => expect(fetchRuns).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("a failing read stays silent: the run pages and the toasts still work", async () => {
    fetchRuns.mockRejectedValue(new Error("boom"));
    const { container } = render(<RunsInProgress />);
    await waitFor(() => expect(fetchRuns).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});

describe("RunsInProgress — a run ends between two reads (krizaka-internal#8355)", () => {
  const ROW_HEIGHT = 40;
  /** What moved: the words of the row and the frames it played. */
  let played: { row: string | null; frames: Keyframe[] }[] = [];

  beforeEach(() => {
    jest.useFakeTimers();
    played = [];
    // jsdom lays nothing out and plays nothing: a row stands at its rank, and an animation is written down.
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const rank = this.tagName === "LI" ? [...(this.parentElement?.children ?? [])].indexOf(this) : 0;
      return new DOMRect(0, rank * ROW_HEIGHT, 300, ROW_HEIGHT);
    });
    Object.assign(HTMLElement.prototype, {
      getAnimations: () => [],
      animate(this: HTMLElement, frames: Keyframe[]) {
        played.push({ row: this.querySelector("a")?.getAttribute("href") ?? null, frames });
        return Object.assign(new EventTarget(), { cancel: jest.fn(), finish: jest.fn() });
      },
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
    Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
  });

  /** Three runs are listed, then the next read, five seconds later, says the second one has ended. */
  const watchOneEnd = async () => {
    fetchRuns.mockResolvedValue([run("r1", "RUNNING"), run("r2", "RUNNING"), run("r3", "RUNNING")]);
    render(<RunsInProgress />);
    await act(() => jest.advanceTimersByTimeAsync(0));
    const rows = screen.getAllByRole("listitem");
    fetchRuns.mockResolvedValue([run("r1", "RUNNING"), run("r2", "SUCCEEDED"), run("r3", "RUNNING")]);
    await act(() => jest.advanceTimersByTimeAsync(5000));
    return rows;
  };

  it("its row fades out and the one below slides up from where it was", async () => {
    mockMotionAllowed();
    const [first, , third] = await watchOneEnd();
    expect(screen.getAllByRole("listitem")).toEqual([first, third]);
    expect(played).toEqual([
      { row: "/studios/runs/r3", frames: [{ translate: "0px 40px" }, { translate: "0px 0px" }] },
      { row: "/studios/runs/r2", frames: [{ opacity: 1 }, { opacity: 0 }] },
    ]);
  });

  it("under reduced motion the row is gone and the others are in place at once", async () => {
    mockReducedMotion();
    const [first, , third] = await watchOneEnd();
    expect(screen.getAllByRole("listitem")).toEqual([first, third]);
    expect(played).toEqual([]);
  });
});
