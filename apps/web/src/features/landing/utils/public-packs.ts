import type { PublicHomeDictionary } from "@/core/context/translations.publicHome";

export type PublicPackId = keyof PublicHomeDictionary["packs"]["items"];

/**
 * The packs the public site names, in the order of the page; those with a recorded result are in `pack-results.ts`. Their words are
 * `t.publicHome.packs.items`; the test holds each one to its pack in the catalogue (`packs/` of this repository).
 */
export const PUBLIC_PACKS = [
  { id: "media" },
  { id: "documents" },
  { id: "french" },
  { id: "privacy" },
  { id: "prospecting" },
  { id: "realEstate" },
  { id: "insights" },
  { id: "wellbeing" },
  { id: "contributor" },
] as const satisfies readonly { id: PublicPackId }[];
