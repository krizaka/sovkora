import { fireEvent, render, screen } from "@testing-library/react";
import { translations } from "@/core/context/translations";
import { StudioResults } from "@/features/landing/components/home/StudioResults";
import { mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

jest.mock("@/core/context/LocaleContext", () => ({ useTranslation: () => ({ t: translations.fr, locale: "fr" }) }));

beforeEach(mockReducedMotion);

/** The parts of a result, in their order, with the wait each one asks for. */
const steps = (id: string) =>
  [...screen.getByTestId(id).querySelectorAll<HTMLElement>("[data-reveal]")].map((part) => [
    part.dataset.reveal,
    /--kz-delay:(\w+)/.exec(part.className)?.[1],
  ]);
const WRITTEN_THEN_SHOWN = [
  ["write", undefined],
  ["rise", "900ms"],
  ["rise", "900ms"],
];

it("writes the sentence, then brings its result", () => {
  render(<StudioResults />);
  expect(steps("result-terrace")).toEqual(WRITTEN_THEN_SHOWN);
  const { port } = translations.fr.publicHome.results.items;
  fireEvent.mouseDown(screen.getByRole("tab", { name: new RegExp(port.name) }));
  expect(steps("result-port")).toEqual(WRITTEN_THEN_SHOWN);
});
