import { fill } from "@/core/context/fill";
import type { translations } from "@/core/context/translations";

/** The words of a player, from the page's own. */
export const playerLabels = (words: (typeof translations)["fr"]["publicHome"]["player"]) => ({
  ...words,
  speed: (rate: number) => fill(words.speed, { rate }),
  captions: () => "",
  time: (time: string, duration: string) => fill(words.time, { time, duration }),
});
