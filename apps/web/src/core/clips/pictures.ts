import { z } from "zod";
import data from "@/../content/media-registry.json";
import { MediaOrigin, showable } from "@/core/clips/media-registry";
import type { Locale } from "@/core/context/translations";
import { hasMedia, mediaUrl } from "@/core/media/cdn";

/** The results and captures the public home may show; what each one shows, in words, is `t.publicHome.alt[id]`. */
export const PICTURE_IDS = [
  "la-meme-scene",
  "mtl-terrasse",
  "karine",
  "old-port",
  "jules",
  "mtl-snow",
  "tous-dehors",
  "flamant",
  "cable-car",
  "cinematic-view",
  "cinematic-export",
] as const;
export type PictureId = (typeof PICTURE_IDS)[number];

/**
 * Where a picture comes from, as the page says it (`t.publicHome.credit`): a film of ours is never credited to Sovkora
 * (krizaka-internal#8607), and the mock-up of what is coming says so. Declared on every entry: one without it stops the build.
 */
export const PictureCredit = {
  OurFilm: "our-film",
  MadeInSovkora: "made-in-sovkora",
  ComingSoon: "coming-soon",
} as const;
export type PictureCredit = (typeof PictureCredit)[keyof typeof PictureCredit];

const picture = z.object({
  id: z.enum(PICTURE_IDS),
  credit: z.enum([PictureCredit.OurFilm, PictureCredit.MadeInSovkora, PictureCredit.ComingSoon]),
  origin: z.enum([MediaOrigin.Test, MediaOrigin.Founder, MediaOrigin.Generated]),
  owner: z.string().min(1),
  location: z.string().min(1),
  /** A recording: `location` is the name its .mp4, .webm and -poster.webp share. */
  loop: z.boolean().optional(),
  /** A recording published as a .webm alone: the image it starts from, shown before it plays and where it cannot. */
  still: z.string().min(1).optional(),
  /** A recording also published in 1920 pixels: `<location>-1920` is the name of its three files, for a large screen. */
  large: z.boolean().optional(),
  /** A recording also published upright, in 720 x 900: `<location>-phone` is the name of its three files, for a phone. */
  phone: z.boolean().optional(),
  /**
   * The whole film the recording is taken from, with its sound: `<location>-<language>-9x16-720` for a phone and
   * `<location>-<language>-horizontal-1280` for a desktop, each an .mp4 and its -poster.webp. `single`: one upright file, without a
   * language in its name, for every screen.
   */
  film: z
    .object({ location: z.string().min(1), seconds: z.number().positive(), single: z.boolean().optional() })
    .optional(),
  /** How long the recording lasts, in seconds: its time on screen when the pictures turn by themselves. */
  seconds: z.number().positive().optional(),
  /** A capture taken in both themes: `location` is the name its -light.jpg and -dark.jpg share. */
  looks: z.boolean().optional(),
  /**
   * A screen of the product, taken on a desktop and on a phone: `location` is the name its -wide-fr.webp and -phone-fr.webp share.
   * An English take (-wide-en.webp, -phone-en.webp) serves the English page once it is published; until then the French one does.
   */
  screens: z.boolean().optional(),
  reason: z.string().min(1),
  founderYes: z.boolean().optional(),
  blocked: z.string().min(1).optional(),
  uses: z.array(z.object({ page: z.string().min(1), role: z.string().min(1) })),
});
export type PictureEntry = z.infer<typeof picture>;

/** The pictures of the registry, parsed once: `pictures` of `content/media-registry.json` (krizaka-internal#3339). */
export const PICTURES: readonly PictureEntry[] = z.object({ pictures: z.array(picture) }).parse(data).pictures;

/** One screen, in the frame of a desktop and in the frame of a phone. */
export interface ScreenTake {
  wide: string;
  phone: string;
}

/** A recording: its still and its files. */
export interface Recording {
  src: string;
  sources: { webm: string; mp4?: string };
}

/** A whole film, in each language and in the shape of each screen. */
export interface ShownFilm {
  seconds: number;
  /** Upright on every screen: it has no lying file. */
  single: boolean;
  takes: Record<Locale, Record<keyof ScreenTake, { src: string; poster: string }>>;
}

/** The film a picture offers where it turns with others: one made for every screen. A `single` one is offered in the row of films only. */
export const filmInTurn = ({ film }: ShownPicture): ShownFilm | undefined => (film?.single ? undefined : film);

/** A picture as a page draws it: its still, its recording when it moves (and the large and upright ones), its film, its dark version when it follows the theme. */
export interface ShownPicture {
  id: PictureId;
  credit: PictureCredit;
  seconds?: number;
  src: string;
  dark?: string;
  sources?: Recording["sources"];
  large?: Recording;
  phone?: Recording;
  film?: ShownFilm;
  screens?: Record<Locale, ScreenTake>;
}

const loopFiles = (name: string) => [`${name}-poster.webp`, `${name}.webm`, `${name}.mp4`];
const recordingOf = (name: string): Recording => {
  const [src, webm, mp4] = loopFiles(name).map(mediaUrl);
  return { src, sources: { webm, mp4 } };
};
const largeOf = ({ location }: PictureEntry) => `${location}-1920`;
const phoneOf = ({ location }: PictureEntry) => `${location}-phone`;

type FilmEntry = NonNullable<PictureEntry["film"]>;
const FILM_SHAPE = { wide: "horizontal-1280", phone: "9x16-720" } as const;
const filmTake = ({ location, single }: FilmEntry, locale: Locale, screen: keyof ScreenTake) => {
  const name = single ? `${location}-${FILM_SHAPE.phone}` : `${location}-${locale}-${FILM_SHAPE[screen]}`;
  return { src: `${name}.mp4`, poster: `${name}-poster.webp` };
};
const filmFiles = (film: FilmEntry) =>
  (["fr", "en"] as const).flatMap((locale) =>
    (["wide", "phone"] as const).flatMap((screen) => Object.values(filmTake(film, locale, screen))),
  );
function filmOf(film: FilmEntry): ShownFilm {
  const take = (locale: Locale, screen: keyof ScreenTake) => {
    const { src, poster } = filmTake(film, locale, screen);
    return { src: mediaUrl(src), poster: mediaUrl(poster) };
  };
  const takes = (locale: Locale) => ({ wide: take(locale, "wide"), phone: take(locale, "phone") });
  return { seconds: film.seconds, single: Boolean(film.single), takes: { fr: takes("fr"), en: takes("en") } };
}

const takeOf = (location: string, locale: Locale): ScreenTake => ({
  wide: `${location}-wide-${locale}.webp`,
  phone: `${location}-phone-${locale}.webp`,
});

/** The take of each language: the French one stands in for an English one that is not published. */
function screensOf(location: string): Record<Locale, ScreenTake> {
  const published = (take: ScreenTake): ScreenTake => ({ wide: mediaUrl(take.wide), phone: mediaUrl(take.phone) });
  const [fr, en] = [takeOf(location, "fr"), takeOf(location, "en")];
  return { fr: published(fr), en: published(hasMedia(en.wide) && hasMedia(en.phone) ? en : fr) };
}

/** The CDN files of an entry: every one must be published before the entry is shown. */
function filesOf(entry: PictureEntry): string[] {
  const { location, loop, looks, screens, large, phone, film } = entry;
  if (screens) {
    return Object.values(takeOf(location, "fr"));
  }
  if (entry.still) {
    return [entry.still, `${location}.webm`];
  }
  if (loop) {
    const names = [location, ...(large ? [largeOf(entry)] : []), ...(phone ? [phoneOf(entry)] : [])];
    return [...names.flatMap(loopFiles), ...(film ? filmFiles(film) : [])];
  }
  return looks ? [`${location}-light.jpg`, `${location}-dark.jpg`] : [location];
}

function shown(entry: PictureEntry): ShownPicture {
  const { id, credit, location, seconds, film } = entry;
  const said = { id, credit, ...(seconds ? { seconds } : {}) };
  if (entry.screens) {
    return { ...said, src: mediaUrl(takeOf(location, "fr").wide), screens: screensOf(location) };
  }
  if (entry.still) {
    return { ...said, src: mediaUrl(entry.still), sources: { webm: mediaUrl(`${location}.webm`) } };
  }
  if (entry.loop) {
    return {
      ...said,
      ...recordingOf(location),
      ...(entry.large ? { large: recordingOf(largeOf(entry)) } : {}),
      ...(entry.phone ? { phone: recordingOf(phoneOf(entry)) } : {}),
      ...(film ? { film: filmOf(film) } : {}),
    };
  }
  return entry.looks
    ? { ...said, src: mediaUrl(`${location}-light.jpg`), dark: mediaUrl(`${location}-dark.jpg`) }
    : { ...said, src: mediaUrl(location) };
}

/**
 * The pictures of one page section, by role, in the registry's order: only those that may be shown and whose every file is
 * published. A section that gets none is not drawn (no placeholder).
 */
export function sectionPictures(
  page: string,
  role: string,
  pictures: readonly PictureEntry[] = PICTURES,
): ShownPicture[] {
  return pictures
    .filter((p) => showable(p) && p.uses.some((u) => u.page === page && u.role === role))
    .filter((p) => filesOf(p).every(hasMedia))
    .map(shown);
}
