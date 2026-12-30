import "@testing-library/jest-dom";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@krizaka/ui/theme";
import { mockReducedMotion } from "@/__tests__/helpers/reduced-motion";
import { sectionPictures } from "@/core/clips/pictures";
import { AuthFlagsProvider } from "@/core/context/AuthFlagsContext";
import { translations, type Locale } from "@/core/context/translations";
import { PacksPage } from "@/features/landing/components/home/PacksPage";
import { PACK_RESULTS } from "@/features/landing/utils/pack-results";

jest.mock("next/navigation", () => ({ usePathname: () => "/catalogue", useRouter: () => ({ push: jest.fn() }) }));

let mockLocale: Locale = "en";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale, setLocale: jest.fn() }),
}));

const LOCALES: Locale[] = ["en", "fr"];
/** The words with their own no-break spaces: the default reading turns them into plain ones. */
const asWritten = { normalizer: (text: string) => text.trim() };
const CLOSED = { login: false, signup: false, github: false, google: false };

beforeEach(mockReducedMotion);

describe("the carousel of the packs page (krizaka-internal#8613)", () => {
  it.each(LOCALES)("opens on the cinematic pack, said to come soon, then the recorded results (%s)", (locale) => {
    mockLocale = locale;
    render(
      <AuthFlagsProvider flags={CLOSED}>
        <ThemeProvider>
          <PacksPage />
        </ThemeProvider>
      </AuthFlagsProvider>,
    );
    const { alt, carousel, cinematic, credit, packs } = translations[locale].publicHome;
    const shown = sectionPictures("packs", "packs");
    expect(shown.map(({ id }) => id)).toEqual(["cinematic-view", ...PACK_RESULTS.map(({ output }) => output)]);
    const box = within(screen.getByRole("region", { name: packs.carousel }));
    expect(box.getByText(cinematic.soon, asWritten)).toBeInTheDocument();
    for (const picture of shown) {
      expect(box.getByRole("img")).toHaveAccessibleName(alt[picture.id]);
      expect(box.getByText(credit[picture.credit], asWritten)).toBeInTheDocument();
      fireEvent.click(box.getByRole("button", { name: carousel.next }));
    }
  });
});
