import "@testing-library/jest-dom";
import { render, screen, within } from "@testing-library/react";
import { translations } from "@/core/context/translations";
import { HomeHero } from "@/features/landing/components/home/HomeHero";
import { mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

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
});
