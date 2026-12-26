import type { PublicHomeDictionary } from "@/core/context/translations.publicHome";

export type PublicPackId = keyof PublicHomeDictionary["packs"]["items"];

/**
 * The packs the public site names, in the order of the page, and whether one of its results exists (`real`). Their words are
 * `t.publicHome.packs.items`; the test holds each one to its pack in the catalogue (`packs/` of this repository).
 */
export const PUBLIC_PACKS = [
  { id: "media", real: true },
  { id: "documents", real: true },
  { id: "french", real: false },
  { id: "privacy", real: false },
  { id: "prospecting", real: false },
  { id: "realEstate", real: false },
  { id: "insights", real: false },
  { id: "wellbeing", real: false },
  { id: "contributor", real: false },
] as const satisfies readonly { id: PublicPackId; real: boolean }[];
