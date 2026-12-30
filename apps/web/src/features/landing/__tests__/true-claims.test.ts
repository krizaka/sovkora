import retired from "@/../content/retired-claims.json";
import { FEATURE_LIST, SITE_DESCRIPTION, SITE_DESCRIPTION_FR, SITE_TITLE, SITE_TITLE_FR } from "@/app/_seo/seo";
import { MEDIA_REGISTRY } from "@/core/clips/media-registry";
import { translations } from "@/core/context/translations";
import { PICTURES, PictureCredit, sectionPictures } from "@/core/clips/pictures";

const LOCALES = ["fr", "en"] as const;

/** The retired claims a text makes, as `claim: phrase` (krizaka-internal#7446). */
const claimsIn = (text: string): string[] => {
  const said = text.toLowerCase().replaceAll("\u2019", "'");
  return retired.claims.flatMap(({ id, phrases }) => phrases.filter((p) => said.includes(p)).map((p) => `${id}: ${p}`));
};

describe("the public home says only what is true today (krizaka-internal#7446)", () => {
  it("says in no search line that data never leaves or that an agent waits for its plan", () => {
    expect(
      claimsIn([SITE_TITLE, SITE_DESCRIPTION, SITE_TITLE_FR, SITE_DESCRIPTION_FR, ...FEATURE_LIST].join(" ")),
    ).toEqual([]);
  });

  it.each(LOCALES)("says neither in the %s words of the public home and of the packs page", (locale) => {
    expect(claimsIn(JSON.stringify(translations[locale].publicHome))).toEqual([]);
  });

  it.each(LOCALES)("says neither in the %s words the public pages share", (locale) => {
    expect(claimsIn(JSON.stringify(translations[locale].landing))).toEqual([]);
  });

  it("shows no recording that shows credits: the studio run stays blocked until it is recorded again", () => {
    const studioRun = MEDIA_REGISTRY.media.find((m) => m.id === "phone-studio");
    expect(studioRun?.blocked).toMatch(/credits/);
    const shown = ["hero", "result", "phone"].flatMap((role) => sectionPictures("home", role));
    expect(shown.filter((p) => p.src.includes("phone-studio"))).toEqual([]);
  });

  it.each(LOCALES)("never says that Sovkora made our films (%s)", (locale) => {
    const { alt, atWork, carousel, credit } = translations[locale].publicHome;
    const films = PICTURES.filter((p) => p.location.includes("/films/"));
    expect(films).toHaveLength(4);
    expect(films.filter((p) => p.credit !== PictureCredit.OurFilm)).toEqual([]);
    const words = [credit[PictureCredit.OurFilm], carousel.label, ...films.map(({ id }) => alt[id])];
    expect(words.filter((said) => /sovkora|\{brand\}|\bAI\b|\bIA\b/.test(said))).toEqual([]);
    // « The images, shots and music of our film come from Sovkora » stood here until 2026-12-30.
    expect(atWork.lines.filter((line) => /our film|notre film/i.test(line))).toEqual([]);
  });
});
