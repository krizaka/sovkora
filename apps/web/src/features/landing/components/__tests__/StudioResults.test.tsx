import { act, fireEvent, render, screen } from "@testing-library/react";
import { translations } from "@/core/context/translations";
import { StudioResults } from "@/features/landing/components/home/StudioResults";
import { mockMotionAllowed, mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

jest.mock("@/core/context/LocaleContext", () => ({ useTranslation: () => ({ t: translations.fr, locale: "fr" }) }));

const { terrace, port } = translations.fr.publicHome.results.items;
/** The sections reached: each observer is told that what it watches is on screen. */
let reach: () => void;
beforeEach(() => {
  jest.useFakeTimers();
  const told: (() => void)[] = [];
  globalThis.IntersectionObserver = class {
    constructor(tell: IntersectionObserverCallback) {
      told.push(() =>
        tell([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver),
      );
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  reach = () => act(() => told.forEach((tell) => tell()));
});
afterEach(() => jest.useRealTimers());

const pass = (milliseconds: number) => act(() => void jest.advanceTimersByTime(milliseconds));
const stateOf = (id: string) => {
  const result = screen.getByTestId(id);
  const typed = result.querySelector<HTMLElement>("[data-typed]");
  return {
    typed: Number(typed?.dataset.typed),
    takes: typed?.textContent,
    said: result.querySelector(".sr-only")?.textContent,
    isShown: result.querySelector("[data-result-media]")?.getAttribute("data-reveal") === "rise",
  };
};

it("writes the sentence, then brings its result", () => {
  mockMotionAllowed();
  render(<StudioResults />);
  // Whole for a screen reader, and in its whole place, before the first character.
  expect(stateOf("result-terrace")).toEqual({ typed: 0, takes: terrace.given, said: terrace.given, isShown: false });
  reach();
  pass(600);
  const midway = stateOf("result-terrace");
  expect(midway.typed).toBeGreaterThan(10);
  expect(midway.typed).toBeLessThan(terrace.given.length);
  expect(midway).toMatchObject({ takes: terrace.given, isShown: false });
  pass(1000);
  expect(stateOf("result-terrace")).toMatchObject({ typed: terrace.given.length, isShown: true });

  fireEvent.mouseDown(screen.getByRole("tab", { name: new RegExp(port.name) }));
  expect(stateOf("result-port")).toMatchObject({ typed: 0, isShown: false });
  reach();
  pass(1600);
  expect(stateOf("result-port")).toMatchObject({ typed: port.given.length, isShown: true });
});

it("types nothing under reduced motion: the sentence and its result are there", () => {
  mockReducedMotion();
  render(<StudioResults />);
  const result = screen.getByTestId("result-terrace");
  expect(result.querySelector("blockquote")?.textContent).toBe(terrace.given);
  expect(result.querySelector("[data-typed], .invisible")).toBeNull();
});
