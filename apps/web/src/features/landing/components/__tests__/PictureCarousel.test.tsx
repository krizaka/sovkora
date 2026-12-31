import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { sectionPictures } from "@/core/clips/pictures";
import { fill } from "@/core/context/fill";
import { type Locale, translations } from "@/core/context/translations";
import { PictureCarousel } from "@/features/landing/components/home/PictureCarousel";

let mockLocale: Locale = "fr";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale }),
}));

beforeEach(() => jest.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue());

/** A window of this width, where motion is allowed. */
const openAt = (width: number) => {
  globalThis.matchMedia = ((media: string) => {
    const limit = /min-width: ([0-9]+)(px|rem)/.exec(media);
    const matches = limit !== null && width >= Number(limit[1]) * (limit[2] === "rem" ? 16 : 1);
    return { matches, media, addEventListener: jest.fn(), removeEventListener: jest.fn() };
  }) as unknown as typeof globalThis.matchMedia;
};
const filesIn = (root: HTMLElement) =>
  [...root.querySelectorAll("img, video, source")].flatMap((el) =>
    ["src", "poster"].map((name) => el.getAttribute(name)).filter((file) => file !== null),
  );

describe("the size of the films in the first screen (krizaka-internal#8613, krizaka-internal#8647)", () => {
  const [film] = sectionPictures("home", "hero").filter(({ id }) => id === "la-meme-scene");

  it.each([
    [390, "-phone"],
    [639, "-phone"],
    [640, ""],
    [1023, ""],
    [1024, "-1920"],
    [1920, "-1920"],
  ])("plays each size of the film and its poster on its own screen, never two (%s: %s)", (width, size) => {
    openAt(width);
    const files = filesIn(render(<PictureCarousel pictures={[film]} />).container);
    expect(files).toHaveLength(4);
    const name = new RegExp(`/loop-la-meme-scene${size}(-poster)?\\.[0-9a-f]+\\.`);
    expect(files.filter((file) => !name.test(file))).toEqual([]);
    cleanup();
  });

  it("is sent with the poster of a phone: it never asks for the file of a larger screen", () => {
    const page = renderToString(<PictureCarousel pictures={[film]} />);
    expect(page).toContain("loop-la-meme-scene-phone-poster.");
    expect(page).not.toMatch(/loop-la-meme-scene(-1920)?(-poster)?\./);
  });
});

describe("the whole film (krizaka-internal#8647)", () => {
  const pictures = sectionPictures("home", "hero");
  const opener = () =>
    screen.queryByRole("button", { name: fill(translations.fr.publicHome.film.open, { seconds: 40 }) });

  it.each([
    ["fr", 390, "la-meme-scene-fr-9x16-720"],
    ["en", 390, "la-meme-scene-en-9x16-720"],
    ["fr", 1440, "la-meme-scene-fr-horizontal-1280"],
    ["en", 1440, "la-meme-scene-en-horizontal-1280"],
  ] as const)(
    "opens the whole film on a press only, in the shape of the screen and the language of the page (%s, %s)",
    async (locale, width, name) => {
      mockLocale = locale;
      openAt(width);
      render(<PictureCarousel pictures={pictures} />);
      const { carousel, film } = translations[locale].publicHome;
      fireEvent.click(screen.getByRole("button", { name: carousel.next }));
      expect(document.body.innerHTML).not.toContain(name);
      fireEvent.click(screen.getByRole("button", { name: fill(film.open, { seconds: 40 }) }));
      const dialog = await screen.findByRole("dialog");
      expect(dialog.innerHTML).toContain(`/${name}.`);
      expect(dialog.querySelector("video")?.muted).toBe(false);
      fireEvent.click(within(dialog).getByRole("button", { name: film.close }));
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );

  it("holds the pictures still behind an open film, and plays them again when it closes", async () => {
    mockLocale = "fr";
    openAt(1440);
    render(<PictureCarousel pictures={pictures} />);
    const { carousel, film } = translations.fr.publicHome;
    const loops = () => screen.getByTestId("hero-results").querySelectorAll("video").length;
    fireEvent.click(screen.getByRole("button", { name: carousel.next }));
    expect(loops()).toBeGreaterThan(0);
    fireEvent.click(opener() as HTMLElement);
    const dialog = await screen.findByRole("dialog");
    expect(loops()).toBe(0);
    fireEvent.click(within(dialog).getByRole("button", { name: film.close }));
    expect(loops()).toBeGreaterThan(0);
  });

  it("offers the film on its own entry only", () => {
    mockLocale = "fr";
    openAt(390);
    render(<PictureCarousel pictures={pictures} />);
    const { next } = translations.fr.publicHome.carousel;
    const offered = pictures.map(({ id }) => {
      const isOffered = opener() !== null;
      fireEvent.click(screen.getByRole("button", { name: next }));
      return isOffered ? id : null;
    });
    expect(offered.filter(Boolean)).toEqual(["la-meme-scene"]);
  });
});
