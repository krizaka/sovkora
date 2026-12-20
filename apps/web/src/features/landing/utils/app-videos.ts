import { subDays } from "date-fns";
import manifest from "@/../content/app-videos.json";

/**
 * The videos of the Download page: recorded by the web journeys (scripts/showcase-web.mjs, krizaka/.github#315, the `app-videos`
 * workflow), uploaded to Bunny, listed in `content/app-videos.json` by an automated pull request. The page reads only this list;
 * never a typed URL.
 */
export interface AppVideo {
  platform: string;
  flow: string;
  seconds: number;
  capturedAt: string;
  files: { webm: string; mp4: string; poster: string };
}

export const APP_VIDEOS: readonly AppVideo[] = manifest.videos;

/** A video older than this is stale: the daily watch `.github/workflows/stale-videos.yml` raises the alert `stale-videos/sovkora`, so the recording job is looked at (#315, krizaka-internal#3626). Never a test that reads the clock. */
// @fixed: the guard of krizaka/.github#315 — a recording older than two weeks means the e2e job stopped publishing
export const MAX_AGE_DAYS = 14;

/** The id of a video in the messages (`desktop.videos.items.<id>`). */
export const videoId = (v: Pick<AppVideo, "platform" | "flow">): string => `${v.platform}-${v.flow}`;

/** A file of the manifest as an address of the media CDN. */
export const videoUrl = (path: string): string => `${manifest.cdn}/${path}`;

/** The videos recorded more than MAX_AGE_DAYS before `now`. */
export const staleVideos = (now: Date, videos: readonly AppVideo[] = APP_VIDEOS): AppVideo[] => {
  const cutoff = subDays(now, MAX_AGE_DAYS);
  return videos.filter((v) => new Date(v.capturedAt) < cutoff);
};

/**
 * The videos held off every page until they are recorded again, by id, with why: the manifest is written by the recording job, so the
 * hold lives here. A video is shown again by removing its line once its new recording is checked.
 */
export const HELD_VIDEOS: Readonly<Record<string, string>> = {
  "mac-control-panel":
    "The recording shows the product's old code name in its pixels (founder, 2026-12-20): to record again.",
};

const isShown = (v: Pick<AppVideo, "platform" | "flow">): boolean => HELD_VIDEOS[videoId(v)] === undefined;

/** The Mac app's film (platform `mac`): shown beside the Mac download button, not in the grid; never a held one. */
export const macVideo = (videos: readonly AppVideo[] = APP_VIDEOS): AppVideo | undefined =>
  videos.find((v) => v.platform === "mac" && isShown(v));

/** The WebVTT tracks of a video with words for them (`desktop.videos.items.<id>.cues`), English and French. */
export const captionTracks = (v: Pick<AppVideo, "platform" | "flow">) =>
  [
    { lang: "en", label: "English" },
    { lang: "fr", label: "Français" },
  ].map((t) => ({ ...t, src: `/desktop/videos/captions/${videoId(v)}/${t.lang}` }));
