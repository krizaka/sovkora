import "@testing-library/jest-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RunsInProgress } from "@/features/studio/components/RunsInProgress";
import { mockMotionAllowed, mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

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

  /** These runs are listed, then the next read, five seconds later, says which ones are still going. */
  const watch = async (before: string[], after: string[]) => {
    fetchRuns.mockResolvedValue(before.map((id) => run(id, "RUNNING")));
    const { container } = render(<RunsInProgress />);
    await act(() => jest.advanceTimersByTimeAsync(0));
    const rows = screen.getAllByRole("listitem");
    fetchRuns.mockResolvedValue(before.map((id) => run(id, after.includes(id) ? "RUNNING" : "SUCCEEDED")));
    await act(() => jest.advanceTimersByTimeAsync(5000));
    return { container, rows, card: container.firstElementChild as HTMLElement };
  };
  const watchOneEnd = async () => (await watch(["r1", "r2", "r3"], ["r1", "r3"])).rows;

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

  /** The card closes with its last rows still in it, out of reach, then is gone when its height is. */
  const closesThenLeaves = ({ container, card }: { container: HTMLElement; card: HTMLElement }, rows: number) => {
    expect(card.querySelectorAll("li")).toHaveLength(rows);
    expect(card).toHaveAttribute("inert");
    expect(card).toHaveAttribute("aria-hidden", "true");
    expect(card).toHaveClass("grid-rows-[0fr]", "opacity-0");
    // The end of another motion inside the card is not the end of its own.
    fireEvent(card.querySelector("a") as Element, closed());
    expect(container).not.toBeEmptyDOMElement();
    fireEvent(card, closed());
    expect(container).toBeEmptyDOMElement();
  };
  const closed = () =>
    Object.assign(new Event("transitionend", { bubbles: true }), { propertyName: "grid-template-rows" });

  it("the only run ends: the card fades and closes its height before it goes", async () => {
    mockMotionAllowed();
    closesThenLeaves(await watch(["r1"], []), 1);
  });

  it("two runs that end together close the card the same way", async () => {
    mockMotionAllowed();
    closesThenLeaves(await watch(["r1", "r2"], []), 2);
  });

  it("a run that starts while the card closes opens it again", async () => {
    mockMotionAllowed();
    const { card } = await watch(["r1"], []);
    fetchRuns.mockResolvedValue([run("r4", "RUNNING")]);
    await act(() => jest.advanceTimersByTimeAsync(5000));
    expect(card).not.toHaveAttribute("inert");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/studios/runs/r4");
  });

  it("a card whose motion never says it ended is gone at the next read", async () => {
    mockMotionAllowed();
    const { container } = await watch(["r1"], []);
    await act(() => jest.advanceTimersByTimeAsync(5000));
    expect(container).toBeEmptyDOMElement();
  });

  it("under reduced motion the card is gone at once with its last run", async () => {
    mockReducedMotion();
    const { container } = await watch(["r1", "r2"], []);
    expect(container).toBeEmptyDOMElement();
  });
});
