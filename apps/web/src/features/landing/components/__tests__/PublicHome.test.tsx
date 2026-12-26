import type * as React from "react";
import "@testing-library/jest-dom";
import axe from "axe-core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@krizaka/ui/theme";
import { AuthFlagsProvider } from "@/core/context/AuthFlagsContext";
import { translations, type Locale } from "@/core/context/translations";
import { RETIRED_NAME, visibleWords } from "@/core/utils/visible-words.testkit";
import { Everywhere } from "@/features/landing/components/home/Everywhere";
import { PacksPage } from "@/features/landing/components/home/PacksPage";
import { PublicHome } from "@/features/landing/components/home/PublicHome";
import { StudioResults } from "@/features/landing/components/home/StudioResults";
import { PUBLIC_PACKS } from "@/features/landing/utils/public-packs";
import { mockMotionAllowed, mockReducedMotion } from "@/features/landing/utils/reduced-motion.testkit";

jest.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: jest.fn() }) }));

let mockLocale: Locale = "en";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale, setLocale: jest.fn() }),
}));

beforeEach(mockReducedMotion);

const CLOSED = { login: false, signup: false, github: false, google: false };
const show = (page: React.ReactNode, locale: Locale = "en") => {
  mockLocale = locale;
  return render(
    <AuthFlagsProvider flags={CLOSED}>
      <ThemeProvider>{page}</ThemeProvider>
    </AuthFlagsProvider>,
  );
};
const LOCALES: Locale[] = ["en", "fr"];
const CONTACT = (locale: Locale) => `https://www.krizaka.com/${locale}/contact?topic=sovkora&source=sovkora-app`;

describe("the public home (krizaka-internal#3339)", () => {
  it.each(LOCALES)("first screen: one main action, « Contact us », and three real results (%s)", (locale) => {
    const { container } = show(<PublicHome />, locale);
    const words = translations[locale].publicHome.hero;
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`${words.title1} ${words.title2}`);
    const actions = [...container.querySelectorAll<HTMLElement>(".public-home-hero a")];
    expect(actions.map((a) => a.textContent)).toEqual([words.contact, words.studios]);
    expect(actions[0]).toHaveAttribute("href", CONTACT(locale));
    expect(actions.map((a) => a.classList.contains("bg-accent"))).toEqual([true, false]);
    expect(within(screen.getByTestId("hero-results")).getAllByRole("img")).toHaveLength(3);
  });

  it("draws every section at once, none waiting for a scroll", () => {
    const { container } = show(<PublicHome />);
    for (const id of ["studios", "apps", "at-work", "limits", "contact"]) {
      expect(container.querySelector(`#${id}`)).toBeInTheDocument();
    }
    expect(container.querySelector("[data-reveal]")).toBeNull();
  });

  it("shows the result picked in the list, with what was given and what came back", () => {
    show(<PublicHome />);
    const { studios, results } = translations.en.publicHome;
    expect(screen.getByTestId("result-miniature")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: new RegExp(studios.shot) }));
    const figure = screen.getByTestId("result-shot");
    expect(figure).toHaveTextContent(results.items.shot.given);
    expect(figure).toHaveTextContent(results.items.shot.got);
  });

  it("draws neither the showcase nor the apps without a real result (no placeholder)", () => {
    const { container, rerender } = show(<StudioResults results={[]} />);
    expect(container.querySelector("section")).toBeNull();
    rerender(<Everywhere captures={[]} />);
    expect(container.querySelector("section")).toBeNull();
  });

  it("stays complete as stills under reduced motion: no recording plays", () => {
    const { container } = show(<PublicHome />);
    expect(container.querySelectorAll("video")).toHaveLength(0);
    expect(within(screen.getByTestId("hero-results")).getAllByRole("img")).toHaveLength(3);
  });

  it("plays the first result where motion is allowed, over its still", () => {
    mockMotionAllowed();
    const { container } = show(<PublicHome />);
    expect(container.querySelectorAll("[data-testid=hero-results] video")).toHaveLength(1);
    expect(within(screen.getByTestId("hero-results")).getAllByRole("img")).toHaveLength(3);
  });

  it("the bar holds the Studios and the packs, the footer the packs page and the contact", () => {
    show(<PublicHome />, "fr");
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("link", { name: "Les packs" })).toHaveAttribute("href", "/catalogue");
    expect(within(footer).getByRole("link", { name: "Contact" })).toHaveAttribute("href", CONTACT("fr"));
    const hrefs = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");
    expect(hrefs.filter((h) => /github|mailto:|pricing|open-source|\/desktop/.test(h))).toEqual([]);
  });
});

describe("the packs page (krizaka-internal#3339)", () => {
  it.each(LOCALES)("names every public pack with its Studios, the real result only where one exists (%s)", (locale) => {
    show(<PacksPage />, locale);
    const { packs } = translations[locale].publicHome;
    const cards = within(screen.getByRole("list", { name: packs.title })).getAllByRole("heading", { level: 2 });
    expect(cards.map((h) => h.textContent)).toEqual(PUBLIC_PACKS.map(({ id }) => packs.items[id].name));
    expect(screen.getAllByText(packs.page.real)).toHaveLength(PUBLIC_PACKS.filter((p) => p.real).length);
  });
});

describe.each([
  ["home", <PublicHome key="home" />],
  ["packs", <PacksPage key="packs" />],
])("the public %s page", (_name, page) => {
  it.each(LOCALES)("has no axe violation and never says the retired name (%s)", async (locale) => {
    const { container } = show(page, locale);
    expect(visibleWords(container)).not.toMatch(RETIRED_NAME);
    expect(container.innerHTML).not.toMatch(RETIRED_NAME);
    const { violations } = await axe.run(container);
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});
