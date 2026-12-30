import { type PictureId, sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import type { PublicHomeDictionary } from "@/core/context/translations.publicHome";

export type ResultId = keyof PublicHomeDictionary["results"]["items"];

interface ResultSpec {
  /** Its words are `t.publicHome.results.items[id]`. */
  id: ResultId;
  /** What came back. */
  output: PictureId;
  /** The sentence typed for it, in English: the page quotes its beginning, and a translation of it in French. */
  sentence: string;
}

/**
 * The results of the home's showcase, in order. The images are runs of the Studio « Montreal at night », which adds its own
 * direction (light, lens, matter) after the sentence; the video is run e8bca125-ada6-4802-a4a9-f123bb6755d6 of
 * `docs/measurements/runs.json` (krizaka-internal#8655).
 */
export const RESULTS: readonly ResultSpec[] = [
  {
    id: "terrace",
    output: "mtl-terrasse",
    sentence:
      "A café terrace on a Montreal street at dusk: string lights over bistro tables with wine glasses and small plates, old greystone facades with wrought-iron balconies, people seen from behind.",
  },
  {
    id: "port",
    output: "old-port",
    sentence:
      "Slow lateral dolly along the quay: the amber lights of the Clock Tower and the lamps shimmer in long reflections on the glassy water, the moored ship's rigging sways very slightly, thin mist drifts across the river, distant silhouettes stroll along the quay, subtle parallax between the tower, the ship and the skyline. Steady cinematic camera, smooth natural motion.",
  },
  {
    id: "snow",
    output: "mtl-snow",
    sentence:
      "A quiet residential street in Montreal during the first snowfall at night, snow falling through warm streetlight, exterior staircases dusted with snow, footprints on the sidewalk.",
  },
];

export interface ShownResult {
  id: ResultId;
  output: ShownPicture;
}

/** The results whose picture the registry shows: one without its real files is left out, never replaced. */
export function shownResults(pictures: readonly ShownPicture[] = sectionPictures("home", "result")): ShownResult[] {
  const byId = new Map(pictures.map((p) => [p.id, p]));
  return RESULTS.flatMap(({ id, output }) => {
    const made = byId.get(output);
    return made ? [{ id, output: made }] : [];
  });
}
