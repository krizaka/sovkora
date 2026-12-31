import "@testing-library/jest-dom";
import { act, fireEvent, render } from "@testing-library/react";
import { ThemeProvider } from "@krizaka/ui/theme";
import { AuthFlagsProvider } from "@/core/context/AuthFlagsContext";
import { type Locale, translations } from "@/core/context/translations";
import { FoldedSection } from "@/features/landing/components/home/FoldedSection";
import { PublicHome } from "@/features/landing/components/home/PublicHome";
import { mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

jest.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: jest.fn() }) }));

let mockLocale: Locale = "en";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale, setLocale: jest.fn() }),
}));

const CLOSED = { login: false, signup: false, github: false, google: false };
const home = (locale: Locale) => {
  mockLocale = locale;
  return render(
    <AuthFlagsProvider flags={CLOSED}>
      <ThemeProvider>
        <PublicHome />
      </ThemeProvider>
    </AuthFlagsProvider>,
  ).container;
};
const foldOf = (page: HTMLElement, id: string) => page.querySelector(`#${id}`)?.closest("details");

beforeEach(mockReducedMotion);
afterEach(() => {
  globalThis.location.hash = "";
});

describe("the text sections of the home (krizaka-internal#8655)", () => {
  it.each(["en", "fr"] as const)(
    "folds the three text sections on a phone, their text still in the page (%s)",
    (locale) => {
      const page = home(locale);
      const { everywhere, atWork, limits } = translations[locale].publicHome;
      const texts = {
        apps: [
          everywhere.lead,
          ...everywhere.phone.lines,
          everywhere.phone.note,
          ...everywhere.mac.lines,
          everywhere.mac.note,
        ],
        "at-work": atWork.lines,
        limits: limits.lines,
      };
      expect(page.querySelectorAll("main details")).toHaveLength(3);
      for (const [id, lines] of Object.entries(texts)) {
        const fold = foldOf(page, id);
        expect(fold).not.toHaveAttribute("open");
        for (const line of lines) {
          expect(fold).toHaveTextContent(line.replaceAll(/\s+/g, " ").trim());
        }
      }
      fireEvent.click(foldOf(page, "limits")?.querySelector("summary") as HTMLElement);
      expect(foldOf(page, "limits")).toHaveAttribute("open");
    },
  );

  it("opens the section a link names, and no other", () => {
    const { container } = render(
      <>
        <a href="#limits">Limits</a>
        {["apps", "limits"].map((id) => (
          <FoldedSection key={id} id={id} title={id}>
            text
          </FoldedSection>
        ))}
      </>,
    );
    fireEvent.click(container.querySelector("a") as HTMLElement);
    expect(foldOf(container, "limits")).toHaveAttribute("open");
    expect(foldOf(container, "apps")).not.toHaveAttribute("open");
  });

  it("opens the section the address names", () => {
    const { container } = render(
      <FoldedSection id="limits" title="Limits">
        text
      </FoldedSection>,
    );
    expect(foldOf(container, "limits")).not.toHaveAttribute("open");
    act(() => {
      globalThis.location.hash = "limits";
      globalThis.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(foldOf(container, "limits")).toHaveAttribute("open");
  });

  it("folds nothing on a wider screen", () => {
    const phone = globalThis.matchMedia;
    globalThis.matchMedia = (query) => {
      const answer = phone(query);
      return query.includes("min-width") ? { ...answer, matches: true } : answer;
    };
    expect(home("en").querySelector("main details")).toBeNull();
  });
});
