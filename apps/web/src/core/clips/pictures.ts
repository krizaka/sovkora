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
  "alps",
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
  /** A recording also published in 1920 pixels: `<location>-1920` is the name of its three files, for a large screen. */
  large: z.boolean().optional(),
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

interface LoopSources {
  webm: string;
  mp4: string;
}

/** A picture as a page draws it: its still, its recording when it moves (and the large one), its dark version when it follows the theme. */
export interface ShownPicture {
  id: PictureId;
  credit: PictureCredit;
  seconds?: number;
  src: string;
  dark?: string;
  sources?: LoopSources;
  large?: { src: string; sources: LoopSources };
  screens?: Record<Locale, ScreenTake>;
}

interface PictureFiles {
  src: string;
  dark?: string;
  webm?: string;
  mp4?: string;
  phone?: string;
  largeSrc?: string;
  largeWebm?: string;
  largeMp4?: string;
}

const loopOf = (name: string) => ({ src: `${name}-poster.webp`, webm: `${name}.webm`, mp4: `${name}.mp4` });

/** The recording of an entry in 1920 pixels. */
const largeOf = ({ location }: PictureEntry) => loopOf(`${location}-1920`);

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
function filesOf(entry: PictureEntry): PictureFiles {
  const { location, loop, looks, screens } = entry;
  if (screens) {
    const { wide, phone } = takeOf(location, "fr");
    return { src: wide, phone };
  }
  if (loop) {
    const large = largeOf(entry);
    return {
      ...loopOf(location),
      ...(entry.large ? { largeSrc: large.src, largeWebm: large.webm, largeMp4: large.mp4 } : {}),
    };
  }
  return looks ? { src: `${location}-light.jpg`, dark: `${location}-dark.jpg` } : { src: location };
}

function shown(entry: PictureEntry): ShownPicture {
  const { src, dark, webm, mp4, largeSrc, largeWebm, largeMp4 } = filesOf(entry);
  return {
    id: entry.id,
    credit: entry.credit,
    ...(entry.seconds ? { seconds: entry.seconds } : {}),
    src: mediaUrl(src),
    ...(dark ? { dark: mediaUrl(dark) } : {}),
    ...(entry.screens ? { screens: screensOf(entry.location) } : {}),
    ...(webm && mp4 ? { sources: { webm: mediaUrl(webm), mp4: mediaUrl(mp4) } } : {}),
    ...(largeSrc && largeWebm && largeMp4
      ? { large: { src: mediaUrl(largeSrc), sources: { webm: mediaUrl(largeWebm), mp4: mediaUrl(largeMp4) } } }
      : {}),
  };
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
    .filter((p) => Object.values(filesOf(p)).every(hasMedia))
    .map(shown);
}
