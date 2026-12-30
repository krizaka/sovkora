import type * as React from "react";
import "@testing-library/jest-dom";
import axe from "axe-core";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@krizaka/ui/theme";
import { sectionPictures } from "@/core/clips/pictures";
import { AuthFlagsProvider } from "@/core/context/AuthFlagsContext";
import { translations, type Locale } from "@/core/context/translations";
import { RETIRED_NAME, visibleWords } from "@/core/utils/visible-words.testkit";
import { CinematicPack } from "@/features/landing/components/home/CinematicPack";
import { Everywhere } from "@/features/landing/components/home/Everywhere";
import { PacksPage } from "@/features/landing/components/home/PacksPage";
import { PackResultPage } from "@/features/landing/components/home/PackResultPage";
import { PictureCarousel } from "@/features/landing/components/home/PictureCarousel";
import { PublicHome } from "@/features/landing/components/home/PublicHome";
import { StudioResults } from "@/features/landing/components/home/StudioResults";
import { PACK_RESULTS, packResultPath } from "@/features/landing/utils/pack-results";
import { PUBLIC_PACKS } from "@/features/landing/utils/public-packs";
import { mockMotionAllowed, mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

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
/** The words with their own no-break spaces: the default reading turns them into plain ones. */
const asWritten = { normalizer: (text: string) => text.trim() };
const CONTACT = (locale: Locale) => `https://www.krizaka.com/${locale}/contact?topic=sovkora&source=sovkora-app`;

describe("the public home (krizaka-internal#3339)", () => {
  it.each(LOCALES)("first screen: one main action, « Contact us », and a real result (%s)", (locale) => {
    const { container } = show(<PublicHome />, locale);
    const words = translations[locale].publicHome.hero;
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`${words.title1} ${words.title2}`);
    const actions = [...container.querySelectorAll<HTMLElement>(".public-home-hero a")];
    expect(actions.map((a) => a.textContent)).toEqual([words.contact, words.studios]);
    expect(actions[0]).toHaveAttribute("href", CONTACT(locale));
    expect(actions.map((a) => a.classList.contains("bg-accent"))).toEqual([true, false]);
    expect(within(screen.getByTestId("hero-results")).getAllByRole("img")).toHaveLength(1);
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
    expect(screen.getByTestId("result-image")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: new RegExp(studios.video) }));
    const figure = screen.getByTestId("result-video");
    expect(figure).toHaveTextContent(results.items.video.given);
    expect(figure).toHaveTextContent(results.items.video.got);
  });

  describe("a pick in the list of results (krizaka-internal#8544)", () => {
    const pick = (listTop: number, press: (tab: HTMLElement) => void = fireEvent.mouseDown) => {
      jest.spyOn(globalThis, "requestAnimationFrame").mockImplementation((draw) => (draw(0), 0));
      const scrolled = jest.fn();
      HTMLElement.prototype.scrollIntoView = scrolled;
      jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
        const top = this.getAttribute("role") === "tablist" ? listTop : 0;
        return { top, bottom: top + 400 } as DOMRect;
      });
      show(<StudioResults />);
      press(screen.getByRole("tab", { name: new RegExp(translations.en.publicHome.studios.video) }));
      return scrolled;
    };
    afterEach(() => jest.restoreAllMocks());

    it("brings the result into view when the list is below it", () => {
      const scrolled = pick(500);
      expect(scrolled).toHaveBeenCalledTimes(1);
      expect(scrolled.mock.contexts[0]).toContainElement(screen.getByTestId("result-video"));
    });

    it("does not move the page when the list is beside it, nor for the keyboard", () => {
      expect(pick(0)).not.toHaveBeenCalled();
      cleanup();
      expect(pick(500, (tab) => fireEvent.keyDown(tab, { key: "Enter" }))).not.toHaveBeenCalled();
    });
  });

  it.each(LOCALES)(
    "turns the pictures of the first screen one at a time, each published, described and credited (%s)",
    (locale) => {
      show(<PublicHome />, locale);
      const { alt, carousel, credit: credits } = translations[locale].publicHome;
      const box = within(screen.getByRole("region", { name: carousel.label }));
      const seen = sectionPictures("home", "hero").map(({ id, credit }) => {
        expect(box.getByRole("img")).toHaveAccessibleName(alt[id]);
        expect(box.getByText(credits[credit])).toBeInTheDocument();
        fireEvent.click(box.getByRole("button", { name: carousel.next }));
        return id;
      });
      expect(seen).toHaveLength(8);
      expect(box.getByRole("img")).toHaveAccessibleName(alt[seen[0]]);
    },
  );

  it("draws no carousel without a picture (no placeholder)", () => {
    const { container } = show(<PictureCarousel pictures={[]} />);
    expect(container.querySelector("section")).toBeNull();
  });

  it("draws no showcase without a real result (no placeholder)", () => {
    const { container } = show(<StudioResults results={[]} />);
    expect(container.querySelector("section")).toBeNull();
  });

  it.each(LOCALES)("keeps the words of the apps without a capture, and draws no frame (%s)", (locale) => {
    const { container } = show(<Everywhere captures={[]} />, locale);
    const { phone, mac } = translations[locale].publicHome.everywhere;
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([phone.title, mac.title]);
    expect(container.querySelector("img")).toBeNull();
  });

  it("stays complete as stills under reduced motion: no recording plays", () => {
    const { container } = show(<PublicHome />);
    expect(container.querySelectorAll("video")).toHaveLength(0);
    expect(within(screen.getByTestId("hero-results")).getAllByRole("img")).toHaveLength(1);
  });

  it("plays the first result where motion is allowed, over its still", () => {
    mockMotionAllowed();
    const { container } = show(<PublicHome />);
    expect(container.querySelectorAll("[data-testid=hero-results] video")).toHaveLength(1);
    expect(within(screen.getByTestId("hero-results")).getAllByRole("img")).toHaveLength(1);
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

describe("the coming cinematic pack (krizaka-internal#8613)", () => {
  it.each(LOCALES)("shows the pack, its pictures and that it comes soon, with nothing to press (%s)", (locale) => {
    const { container } = show(<CinematicPack />, locale);
    const { alt, cinematic } = translations[locale].publicHome;
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(cinematic.title);
    for (const words of [cinematic.lead, cinematic.export, cinematic.soon]) {
      expect(screen.getByText(words, asWritten)).toBeInTheDocument();
    }
    const pictures = screen.getAllByRole("img").map((img) => img.getAttribute("alt"));
    expect(pictures).toEqual([alt["cinematic-view"], alt["cinematic-export"]]);
    expect(container.querySelectorAll("a, button, time, figcaption")).toHaveLength(0);
    expect(container.textContent).not.toMatch(/\d/);
  });

  it("stands on the home, and is not drawn without its pictures", () => {
    expect(show(<PublicHome />).container.querySelector("#cinematic")).toBeInTheDocument();
    cleanup();
    expect(show(<CinematicPack views={[]} exports={[]} />).container).toBeEmptyDOMElement();
  });

  it("gives the phone its own take, and the English page the French one while no English take is published", () => {
    for (const [view] of [sectionPictures("home", "cinematic"), sectionPictures("home", "cinematic-export")]) {
      expect(view.screens?.fr.phone).toContain("-phone-fr.");
      expect(view.screens?.fr.wide).toContain("-wide-fr.");
      expect(view.screens?.en).toEqual(view.screens?.fr);
    }
  });

  it.each(LOCALES)("opens the packs page, said to come soon, then come the recorded results (%s)", (locale) => {
    show(<PacksPage />, locale);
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

describe("the packs page (krizaka-internal#3339)", () => {
  it.each(LOCALES)(
    "names every public pack with its Studios, and leads to the result of those that have one, only those (%s)",
    (locale) => {
      show(<PacksPage />, locale);
      const { packs } = translations[locale].publicHome;
      const cards = within(screen.getByRole("list", { name: packs.title })).getAllByRole("heading", { level: 2 });
      expect(cards.map((h) => h.textContent)).toEqual(PUBLIC_PACKS.map(({ id }) => packs.items[id].name));
      const seen = screen.getAllByRole("link", { name: new RegExp(`^${packs.result.see}`) });
      expect(seen.map((a) => a.getAttribute("href"))).toEqual(PACK_RESULTS.map(({ pack }) => `/catalogue/${pack}`));
      expect(screen.getAllByText(packs.result.see)).toHaveLength(PACK_RESULTS.length);
    },
  );

  it.each(LOCALES)("a dot of the home's list of packs is a link to that pack's result (%s)", (locale) => {
    show(<PublicHome />, locale);
    const { packs } = translations[locale].publicHome;
    const list = screen.getByRole("region", { name: packs.title });
    const links = within(within(list).getByRole("list")).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(PACK_RESULTS.map(({ pack }) => packResultPath(pack)));
    expect(within(list).getAllByRole("listitem")).toHaveLength(PUBLIC_PACKS.length);
  });

  it.each(LOCALES)("a result page shows the piece, its sentence, its model and its time (%s)", (locale) => {
    const { container } = show(<PackResultPage pack="media" />, locale);
    const [result] = PACK_RESULTS;
    const { alt } = translations[locale].publicHome;
    expect(within(screen.getByTestId("pack-result")).getByRole("region", { name: alt[result.output] })).toBeVisible();
    expect(container).toHaveTextContent(result.sentence);
    expect(container).toHaveTextContent(result.model);
    expect(container).toHaveTextContent("3 min 15 s");
    // Without a script the piece is still one plain link away.
    const { file } = translations[locale].publicHome.packs.result;
    expect(screen.getByRole("link", { name: file }).getAttribute("href")).toMatch(/^https:.*\.mp4$/);
  });
});

describe.each([
  ["home", <PublicHome key="home" />],
  ["packs", <PacksPage key="packs" />],
  ["result", <PackResultPage key="result" pack="media" />],
])("the public %s page", (_name, page) => {
  it.each(LOCALES)("has no axe violation and never says the retired name (%s)", async (locale) => {
    const { container } = show(page, locale);
    expect(visibleWords(container)).not.toMatch(RETIRED_NAME);
    expect(container.innerHTML).not.toMatch(RETIRED_NAME);
    const { violations } = await axe.run(container);
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});
