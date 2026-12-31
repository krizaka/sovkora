import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { filmInTurn, sectionPictures } from "@/core/clips/pictures";
import { translations } from "@/core/context/translations";
import { PictureCarousel } from "@/features/landing/components/home/PictureCarousel";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";
import { mockMotionAllowed, mockReducedMotion } from "@/__tests__/helpers/reduced-motion";

jest.mock("@/core/context/LocaleContext", () => ({ useTranslation: () => ({ t: translations.fr, locale: "fr" }) }));

const { loop, carousel, film } = translations.fr.publicHome;
const pictures = sectionPictures("home", "hero");
const [recorded] = pictures.filter(({ sources, film: whole }) => sources && !whole);

/** A browser that plays nothing by itself, as an iPhone in Low Power Mode: only a press lets a video start. */
let isPressed = false;
const plays: HTMLMediaElement[] = [];
beforeEach(() => {
  mockMotionAllowed();
  isPressed = false;
  plays.length = 0;
  jest.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
    if (!isPressed) {
      return Promise.reject(new DOMException("refused", "NotAllowedError"));
    }
    plays.push(this);
    fireEvent.play(this);
    return Promise.resolve();
  });
});
afterEach(() => jest.restoreAllMocks());

const draw = async (page: React.ReactElement) => {
  const drawn = render(page);
  await act(async () => {});
  return drawn.container;
};
const button = () => screen.queryByRole("button", { name: loop.play });
const press = () => {
  isPressed = true;
  fireEvent.click(button() as HTMLElement);
  isPressed = false;
};

describe("a video the browser refuses to start (krizaka-internal#8663)", () => {
  it("offers a play button on a result the browser refused to start, and plays it on a press", async () => {
    const container = await draw(<ResultPicture picture={recorded} />);
    press();
    expect(plays).toEqual([container.querySelector("video")]);
    expect(button()).toBeNull();
  });

  it("offers a play button on the carousel's pictures, and leaves the film its own", async () => {
    await draw(<PictureCarousel pictures={pictures} />);
    const box = within(screen.getByTestId("hero-results"));
    const offered = pictures.map((picture) => {
      const whole = filmInTurn(picture);
      const isOffered = button() !== null;
      expect(isOffered).toBe(Boolean(picture.sources) && !whole);
      if (whole) {
        expect(box.getByRole("button", { name: film.open.replace("{seconds}", String(whole.seconds)) })).toBeTruthy();
      }
      if (isOffered) {
        press();
        expect(button()).toBeNull();
      }
      fireEvent.click(box.getByRole("button", { name: carousel.next }));
      return isOffered;
    });
    expect(offered).toContain(true);
    // Back on the first picture, its clip is a new one, refused again.
    expect(button() !== null).toBe(offered[0]);
  });

  it("adds nothing where a video starts, nor under reduced motion", async () => {
    mockReducedMotion();
    await draw(<ResultPicture picture={recorded} />);
    expect(button()).toBeNull();
    mockMotionAllowed();
    isPressed = true;
    await draw(<ResultPicture picture={recorded} />);
    expect(button()).toBeNull();
  });
});
