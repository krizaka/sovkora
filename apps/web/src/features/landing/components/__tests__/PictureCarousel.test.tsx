import { cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { sectionPictures } from "@/core/clips/pictures";
import { translations } from "@/core/context/translations";
import { PictureCarousel } from "@/features/landing/components/home/PictureCarousel";

jest.mock("@/core/context/LocaleContext", () => ({ useTranslation: () => ({ t: translations.fr, locale: "fr" }) }));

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

describe("the size of the films in the first screen (krizaka-internal#8613)", () => {
  const [film] = sectionPictures("home", "hero");

  it.each([
    [390, false],
    [1023, false],
    [1024, true],
    [1920, true],
  ])("plays the film and its poster in 1920 pixels on a large screen only, never both (%s: %s)", (width, large) => {
    openAt(width);
    const files = filesIn(render(<PictureCarousel pictures={[film]} />).container);
    expect(files).toHaveLength(4);
    expect(files.map((file) => file.includes("-1920"))).toEqual(files.map(() => large));
    cleanup();
  });

  it("is sent with the small poster: a phone never asks for a large file", () => {
    const page = renderToString(<PictureCarousel pictures={[film]} />);
    expect(page).toContain("loop-la-meme-scene-poster.");
    expect(page).not.toContain("-1920");
  });
});
