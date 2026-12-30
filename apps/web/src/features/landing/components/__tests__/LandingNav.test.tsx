import type * as React from "react";
import "@testing-library/jest-dom";
import { mockReducedMotion } from "@/__tests__/helpers/reduced-motion";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { SessionContext } from "next-auth/react";
import { ThemeProvider } from "@krizaka/ui/theme";
import { translations, type Locale } from "@/core/context/translations";
import { AuthFlagsProvider } from "@/core/context/AuthFlagsContext";
import type { AuthFlags } from "@/core/config/auth-flags";
import { LandingFooter } from "@/features/landing/components/LandingFooter";
import { PublicHome } from "@/features/landing/components/home/PublicHome";
import { LandingNav } from "@/features/landing/components/LandingNav";
import { NAV_ENTRIES, entryHref, navActive } from "@/features/landing/utils/site-nav";
import { RETIRED_NAME, visibleWords } from "@/core/utils/visible-words.testkit";
import axe from "axe-core";

const mockPath = { current: "/" };
jest.mock("next/navigation", () => ({ usePathname: () => mockPath.current, useRouter: () => ({ push: jest.fn() }) }));

let mockLocale: Locale = "en";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale, setLocale: jest.fn() }),
}));

beforeAll(mockReducedMotion);

const CLOSED: AuthFlags = { login: false, signup: false, github: false, google: false };

type SessionValue = React.ContextType<typeof SessionContext>;
const SIGNED_OUT = { data: null, status: "unauthenticated", update: async () => null };
const mockSession = { current: SIGNED_OUT as SessionValue };

function renderLanding(locale: Locale, page: React.ReactNode = <PublicHome />, flags: AuthFlags = CLOSED) {
  mockLocale = locale;
  return render(
    <AuthFlagsProvider flags={flags}>
      <SessionContext.Provider value={mockSession.current}>
        <ThemeProvider>{page}</ThemeProvider>
      </SessionContext.Provider>
    </AuthFlagsProvider>,
  );
}

const nav = translations.en.landing.nav;
const bar = () => document.querySelector("header[data-floating]") as HTMLElement;
const desktopNav = () => within(bar()).getAllByRole("navigation", { name: "Sovkora" })[0];

describe("the information architecture of the public bar", () => {
  it("is two words: the Studios, a section of the home, and the packs, a page (krizaka-internal#3339)", () => {
    expect(NAV_ENTRIES.map((e) => entryHref(e, true))).toEqual(["#studios", "/catalogue"]);
    expect(NAV_ENTRIES.map((e) => entryHref(e, false))).toEqual(["/#studios", "/catalogue"]);
    renderLanding("en", <LandingNav />);
    const top = [...desktopNav().querySelectorAll("[data-nav-item]")].map((el) => el.textContent?.trim());
    expect(top).toEqual([nav.studios, nav.packs]);
  });

  it("is the family's floating bar, in the family's order: mark and name · sections · theme, language, Sign in", () => {
    renderLanding("en", <LandingNav />);
    expect(bar().getAttribute("data-floating")).not.toBe("false");
    expect(within(bar()).getByRole("link", { name: nav.home })).toHaveTextContent("Sovkora");
    const order = (name: string | RegExp, role: "link" | "button") => {
      const el = within(bar()).getAllByRole(role, { name })[0];
      return [...bar().querySelectorAll("*")].indexOf(el);
    };
    const positions = [
      order(nav.packs, "link"),
      order(translations.en.header.themeSystem, "button"),
      order(new RegExp(`^${nav.langLabel}`), "button"),
      order(nav.signIn, "link"),
    ];
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(new Set(positions).size).toBe(4);
  });

  it("has no link to the code", () => {
    renderLanding("en", <LandingNav />);
    expect([...bar().querySelectorAll("a")].filter((a) => /github/.test(a.href))).toEqual([]);
  });

  it("keeps the version out of the bar", () => {
    renderLanding("en", <PublicHome />);
    expect(within(bar()).queryByText(/v\d+\.\d+/)).toBeNull();
  });

  it.each([
    ["/", null],
    ["/desktop", null],
    ["/docs", null],
    ["/catalogue", "packs"],
    ["/fr/catalogue", "packs"],
  ] as const)("lights one item at most on %s (%s)", (path, entry) => {
    expect(navActive(path)).toBe(entry);
    mockPath.current = path;
    renderLanding("en", <LandingNav onHome={path === "/"} />);
    const lit = [...desktopNav().querySelectorAll("[data-nav-item][data-active]")].map((el) => el.textContent?.trim());
    expect(lit).toEqual(entry ? [nav[entry]] : []);
    mockPath.current = "/";
  });

  // The open panel is checked in a browser: jsdom applies no CSS, so it sees the wide bar's links and the panel's at once.
  it.each(["en", "fr"] as const)("has no axe violation (%s)", async (locale) => {
    const { container } = renderLanding(locale, <LandingNav />);
    const res = await axe.run(container, { rules: { region: { enabled: false } } });
    expect(res.violations.map((v) => v.id)).toEqual([]);
  });
});

describe("the public bar names the product, never its code name (krizaka-internal#2684)", () => {
  it.each(["en", "fr"] as const)("in %s", (locale) => {
    const { container } = renderLanding(locale, <LandingNav />);
    expect(visibleWords(container)).toContain("Sovkora");
    expect(visibleWords(container)).not.toMatch(RETIRED_NAME);
  });
});

describe("the mobile panel", () => {
  it("has the bar's entries in the same order and the sign-in; theme and language stay in the bar", () => {
    renderLanding("en", <LandingNav />);
    fireEvent.click(screen.getByRole("button", { name: nav.openMenu }));
    const panel = [...bar().querySelectorAll("nav")].at(-1) as HTMLElement;
    const hrefs = [...panel.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["#studios", "/catalogue", "/login"]);
  });

  it("has an anchor target on the home for every anchor", () => {
    const { container } = renderLanding("fr", <PublicHome />);
    for (const e of NAV_ENTRIES) {
      if ("anchor" in e) expect(container.querySelector(`#${e.anchor}`)).not.toBeNull();
    }
  });
});

describe("the language switch", () => {
  it("is the family's: a globe and the current code in the bar, never a row of EN/FR buttons", () => {
    renderLanding("fr", <LandingNav />);
    const trigger = within(bar()).getByRole("button", { name: `${translations.fr.landing.nav.langLabel}: Français` });
    expect(trigger.querySelector("[data-code]")?.getAttribute("data-code")).toBe("fr");
    expect(bar().querySelector("[aria-pressed]")).toBeNull();
  });

  it("lists the languages by their own names, and choosing one sets the locale without leaving the page", () => {
    renderLanding("fr", <LandingNav />);
    fireEvent.click(within(bar()).getByRole("button", { name: `${translations.fr.landing.nav.langLabel}: Français` }));
    const english = screen.getByRole("link", { name: "English" });
    expect(english).toHaveAttribute("hreflang", "en");
    // The click is taken by the app (it sets the locale), the browser does not navigate.
    expect(fireEvent.click(english)).toBe(false);
  });
});

describe("the dev pages' footer", () => {
  it("repeats the bar's entries, the Mac app and the documentation", () => {
    renderLanding("en", <LandingFooter />);
    const hrefs = [...screen.getByRole("contentinfo").querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/#studios", "/catalogue", "/desktop", "/docs"]));
    expect(hrefs).not.toContain("/docs/cli");
    expect(hrefs).not.toContain("/docs/api");
  });
});
