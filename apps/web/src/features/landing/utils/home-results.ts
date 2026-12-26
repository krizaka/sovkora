import { type PictureId, sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import type { PublicHomeDictionary } from "@/core/context/translations.publicHome";

export type ResultId = keyof PublicHomeDictionary["results"]["items"];

interface ResultSpec {
  /** The Studio that made it: its name is `t.publicHome.studios[id]`, its words `t.publicHome.results.items[id]`. */
  id: ResultId;
  /** What came back. */
  output: PictureId;
  /** What was given, when it is a picture; a sentence otherwise. */
  input?: PictureId;
  /** The given sentence is shown as it was typed, in this language. */
  typedIn?: "en";
  /** The result has sound: it plays in a player, on a press, instead of looping in silence. */
  sound?: boolean;
}

/** The results of the home's showcase, in order (boards of 2026-12-24, krizaka-internal#3339). */
export const RESULTS: readonly ResultSpec[] = [
  { id: "miniature", output: "mini-skating" },
  { id: "image", output: "lamp", typedIn: "en" },
  { id: "video", output: "cable-car", sound: true },
  { id: "shot", output: "duck-shot", input: "duck-keyframe" },
];

export interface ShownResult extends Pick<ResultSpec, "id" | "typedIn" | "sound"> {
  output: ShownPicture;
  input?: ShownPicture;
}

/** The results whose every picture the registry shows: one without its real files is left out, never replaced. */
export function shownResults(
  pictures: readonly ShownPicture[] = sectionPictures("home", "result"),
  results: readonly ResultSpec[] = RESULTS,
): ShownResult[] {
  const byId = new Map(pictures.map((p) => [p.id, p]));
  return results.flatMap(({ id, typedIn, sound, output, input }) => {
    const made = byId.get(output);
    const given = input && byId.get(input);
    return made && (!input || given) ? [{ id, typedIn, sound, output: made, input: given }] : [];
  });
}
