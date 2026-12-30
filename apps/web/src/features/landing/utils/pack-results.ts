import { type PictureId, sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import type { PublicPackId } from "@/features/landing/utils/public-packs";
import { PACKS_PATH } from "@/features/landing/utils/site-nav";

/** The recorded result of a pack, with the facts of its run: `docs/measurements/runs.json` holds them, and the test compares. */
export interface PackResult {
  pack: PublicPackId;
  /** The film or the image, by its id in `content/media-registry.json`. */
  output: PictureId;
  runId: string;
  /** The words given to the model, as they were typed, and their language. */
  sentence: string;
  sentenceLang: "en";
  model: string;
  seconds: number;
}

/** One entry per pack with a recorded result: a pack without one has no line and no address (krizaka-internal#8544). */
export const PACK_RESULTS: readonly PackResult[] = [
  {
    pack: "media",
    output: "cable-car",
    runId: "fc7ad9bf-0724-4129-94fb-239d062d57ec",
    sentence:
      "Slow dolly-in toward the cabin: the orange cable-car cabin sways gently on its cable, mist drifts slowly through the valley below, the city lights twinkle, subtle parallax between the pylon, the cabin and the mountains, the first sunrise light slides along the snowy ridges. Steady cinematic camera, smooth natural motion.",
    sentenceLang: "en",
    model: "LTX-Video 0.9.8 13B",
    seconds: 195,
  },
];

export const packResult = (pack: string): PackResult | undefined => PACK_RESULTS.find((r) => r.pack === pack);

/** The address of a pack's result, or nothing when it has none. */
export const packResultPath = (pack: PublicPackId): string | undefined => packResult(pack) && `${PACKS_PATH}/${pack}`;

/** The published film or image of a result. */
export const resultPicture = ({ output }: PackResult): ShownPicture | undefined =>
  sectionPictures("packs", "result").find((p) => p.id === output);
