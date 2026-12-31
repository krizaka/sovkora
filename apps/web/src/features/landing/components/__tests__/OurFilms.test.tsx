import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { type Locale, translations } from "@/core/context/translations";
import { OurFilms, Techniques } from "@/features/landing/components/home/OurFilms";
import { mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

let mockLocale: Locale = "en";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale, setLocale: jest.fn() }),
}));

const LOCALES: Locale[] = ["en", "fr"];

/** A window of 1440 pixels: every « min-width » of the page is met. */
const wideScreen = () => {
  const phone = globalThis.matchMedia;
  globalThis.matchMedia = (query) => {
    const answer = phone(query);
    return query.includes("min-width") ? { ...answer, matches: true } : answer;
  };
};

beforeEach(mockReducedMotion);

describe("our films and their techniques (krizaka-internal#8655)", () => {
  it.each(LOCALES)("shows our two films with their credit, and opens one on a press only (%s)", async (locale) => {
    mockLocale = locale;
    const { container } = render(<OurFilms />);
    const { films, film } = translations[locale].publicHome;
    expect(screen.getByText(films.credit)).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((card) => card.textContent)).toEqual([
      expect.stringContaining("La même scène40 s"),
      expect.stringContaining("Tous dehors35 s"),
    ]);
    expect(container.innerHTML).not.toContain(".mp4");
    fireEvent.click(screen.getByRole("button", { name: /La même scène/ }));
    await screen.findByRole("button", { name: film.close });
    expect(document.querySelector("video")?.outerHTML).toContain(`la-meme-scene-${locale}-9x16-720`);
  });

  it("lays the film that has a lying file on a wide screen, and keeps the other upright", () => {
    mockLocale = "en";
    wideScreen();
    const { container } = render(<OurFilms />);
    const posters = [...container.querySelectorAll("img")].map((img) => img.src);
    expect(posters[0]).toContain("la-meme-scene-en-horizontal-1280-poster");
    expect(posters[1]).toContain("tous-dehors-2-9x16-720-poster");
  });

  it.each(LOCALES)("names each technique by what it shows, never as made by Sovkora (%s)", (locale) => {
    mockLocale = locale;
    render(<Techniques />);
    const { techniques, credit } = translations[locale].publicHome;
    const section = within(screen.getByRole("region", { name: techniques.title }));
    expect(section.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      techniques.names.karine,
      techniques.names.jules,
      techniques.names.flamant,
    ]);
    expect(section.getByText(`${credit["our-film"]}.`)).toBeInTheDocument();
    expect(section.queryByText(/Sovkora/)).toBeNull();
  });

  it("lets a keyboard reach the row of techniques where it scrolls, and only there", () => {
    mockLocale = "en";
    const { unmount } = render(<Techniques />);
    expect(screen.getByRole("list", { name: "The techniques." })).toHaveAttribute("tabindex", "0");
    unmount();
    wideScreen();
    render(<Techniques />);
    expect(screen.getByRole("list", { name: "The techniques." })).not.toHaveAttribute("tabindex");
  });

  it("draws neither section without a published film (no placeholder)", () => {
    const { container } = render(
      <>
        <OurFilms pictures={[]} />
        <Techniques pictures={[]} />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
