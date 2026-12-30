import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { hasMedia } from "@/core/media/cdn";
import { sectionPictures } from "@/core/clips/pictures";
import { translations, type Locale } from "@/core/context/translations";
import { CinematicPack } from "@/features/landing/components/home/CinematicPack";

let mockLocale: Locale = "en";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale, setLocale: jest.fn() }),
}));

const LOCALES: Locale[] = ["en", "fr"];
/** The words with their own no-break spaces: the default reading turns them into plain ones. */
const asWritten = { normalizer: (text: string) => text.trim() };

describe("the coming cinematic pack on the home (krizaka-internal#8613)", () => {
  it.each(LOCALES)("shows the pack, its pictures and that it comes soon, with nothing to press (%s)", (locale) => {
    mockLocale = locale;
    const { container } = render(<CinematicPack />);
    const { alt, cinematic } = translations[locale].publicHome;
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(cinematic.title);
    for (const words of [cinematic.lead, cinematic.export, cinematic.soon]) {
      expect(screen.getByText(words, asWritten)).toBeInTheDocument();
    }
    expect(screen.getAllByRole("img").map((img) => img.getAttribute("alt"))).toEqual([
      alt["cinematic-view"],
      alt["cinematic-export"],
    ]);
    expect(container.querySelectorAll("a, button, time, figcaption")).toHaveLength(0);
    expect(container.textContent).not.toMatch(/\d/);
  });

  it("is not drawn without its pictures", () => {
    const { container } = render(<CinematicPack views={[]} exports={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("gives the phone its own take, and the English page the French one while no English take is published", () => {
    for (const [view] of [sectionPictures("home", "cinematic"), sectionPictures("home", "cinematic-export")]) {
      expect(view.screens?.fr.phone).toContain("-phone-fr.");
      expect(view.screens?.fr.wide).toContain("-wide-fr.");
      expect(hasMedia(`sites/sovkora/home/${view.id}-wide-en.webp`)).toBe(false);
      expect(view.screens?.en).toEqual(view.screens?.fr);
    }
  });
});
