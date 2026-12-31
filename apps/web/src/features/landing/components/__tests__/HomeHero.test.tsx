import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { sectionPictures } from "@/core/clips/pictures";
import { translations } from "@/core/context/translations";
import { HomeHero } from "@/features/landing/components/home/HomeHero";
import { mockMotionAllowed, mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

jest.mock("@/core/context/LocaleContext", () => ({ useTranslation: () => ({ t: translations.en, locale: "en" }) }));

beforeEach(mockReducedMotion);

describe("the first screen of the home (krizaka-internal#8647)", () => {
  it("puts the carousel right under the title on a phone, the buttons after it", () => {
    render(<HomeHero />);
    const [beside, under] = screen
      .getAllByText(translations.en.publicHome.hero.lead)
      .map((lead) => lead.parentElement as HTMLElement);
    // Drawn at one of the two places: beside the title from 40rem, under the pictures below.
    expect(beside).toHaveClass("hidden", "sm:flex");
    expect(under).toHaveClass("flex", "sm:hidden");
    expect(within(under).getAllByRole("link")).toHaveLength(2);
    const [title, pictures] = [screen.getByRole("heading", { level: 1 }), screen.getByTestId("hero-results")];
    expect(title.compareDocumentPosition(pictures)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(pictures.compareDocumentPosition(under)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("opens on the face of Karine, then turns at the pace of each entry", () => {
    mockMotionAllowed();
    render(<HomeHero />);
    const { alt, carousel } = translations.en.publicHome;
    const box = within(screen.getByTestId("hero-results"));
    expect(box.getByRole("img")).toHaveAccessibleName(alt.karine);
    const paces = sectionPictures("home", "hero").map(({ id }) => {
      const clock = screen.getByTestId("hero-results").querySelector<HTMLElement>("[style*=animation-duration]");
      fireEvent.click(box.getByRole("button", { name: carousel.next }));
      return [id, clock?.style.animationDuration];
    });
    expect(paces).toEqual([
      ["karine", "4000ms"],
      ["la-meme-scene", "6000ms"],
      ["mtl-terrasse", "3500ms"],
      ["old-port", "4000ms"],
      ["jules", "4000ms"],
      ["mtl-snow", "3500ms"],
      ["tous-dehors", "4000ms"],
      ["flamant", "4000ms"],
    ]);
  });
});
