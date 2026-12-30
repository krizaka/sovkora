import { z } from "zod";
import data from "@/../content/media-registry.json";
import { MediaOrigin, showable } from "@/core/clips/media-registry";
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
] as const;
export type PictureId = (typeof PICTURE_IDS)[number];

/**
 * Where a picture comes from, as the page says it (`t.publicHome.credit`): a film of ours is never credited to Sovkora
 * (krizaka-internal#8607). Declared on every entry: one without it stops the build.
 */
export const PictureCredit = { OurFilm: "our-film", MadeInSovkora: "made-in-sovkora" } as const;
export type PictureCredit = (typeof PictureCredit)[keyof typeof PictureCredit];

const picture = z.object({
  id: z.enum(PICTURE_IDS),
  credit: z.enum([PictureCredit.OurFilm, PictureCredit.MadeInSovkora]),
  origin: z.enum([MediaOrigin.Test, MediaOrigin.Founder, MediaOrigin.Generated]),
  owner: z.string().min(1),
  location: z.string().min(1),
  /** A recording: `location` is the name its .mp4, .webm and -poster.webp share. */
  loop: z.boolean().optional(),
  /** How long the recording lasts, in seconds: its time on screen when the pictures turn by themselves. */
  seconds: z.number().positive().optional(),
  /** A capture taken in both themes: `location` is the name its -light.jpg and -dark.jpg share. */
  looks: z.boolean().optional(),
  reason: z.string().min(1),
  founderYes: z.boolean().optional(),
  blocked: z.string().min(1).optional(),
  uses: z.array(z.object({ page: z.string().min(1), role: z.string().min(1) })),
});
export type PictureEntry = z.infer<typeof picture>;

/** The pictures of the registry, parsed once: `pictures` of `content/media-registry.json` (krizaka-internal#3339). */
export const PICTURES: readonly PictureEntry[] = z.object({ pictures: z.array(picture) }).parse(data).pictures;

/** A picture as a page draws it: its still, its recording when it moves, its dark version when it follows the theme. */
export interface ShownPicture {
  id: PictureId;
  credit: PictureCredit;
  seconds?: number;
  src: string;
  dark?: string;
  sources?: { webm: string; mp4: string };
}

interface PictureFiles {
  src: string;
  dark?: string;
  webm?: string;
  mp4?: string;
}

/** The CDN files of an entry: every one must be published before the entry is shown. */
function filesOf({ location, loop, looks }: PictureEntry): PictureFiles {
  if (loop) {
    return { src: `${location}-poster.webp`, webm: `${location}.webm`, mp4: `${location}.mp4` };
  }
  return looks ? { src: `${location}-light.jpg`, dark: `${location}-dark.jpg` } : { src: location };
}

function shown(entry: PictureEntry): ShownPicture {
  const { src, dark, webm, mp4 } = filesOf(entry);
  return {
    id: entry.id,
    credit: entry.credit,
    ...(entry.seconds ? { seconds: entry.seconds } : {}),
    src: mediaUrl(src),
    ...(dark ? { dark: mediaUrl(dark) } : {}),
    ...(webm && mp4 ? { sources: { webm: mediaUrl(webm), mp4: mediaUrl(mp4) } } : {}),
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
