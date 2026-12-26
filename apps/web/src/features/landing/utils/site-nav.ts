/**
 * The public bar as data (krizaka-internal#3339, boards approved on 2026-12-24): what the Studios made, a section of the home, and
 * the packs, a page. The bar, the phone panel and the footer read this one list, in this order; the words are `t.landing.nav[id]`.
 */
import { splitLocalePrefix } from "@/core/i18n/locale-negotiation";

/** The public page of the packs. Not `/packs`: that address is the signed-in « Plan & packs ». */
export const PACKS_PATH = "/catalogue";

export const NAV_ENTRIES = [
  { id: "studios", anchor: "studios" },
  { id: "packs", path: PACKS_PATH },
] as const;
export type NavEntry = (typeof NAV_ENTRIES)[number];
export type NavEntryId = NavEntry["id"];

/** The entry whose page is open, or nothing (the home, whose entry is an anchor, and the pages the bar does not name). */
export function navActive(pathname: string | null | undefined): NavEntryId | null {
  const { path } = splitLocalePrefix(pathname ?? "/");
  return NAV_ENTRIES.find((e) => "path" in e && (path === e.path || path.startsWith(`${e.path}/`)))?.id ?? null;
}

/** The address of an entry: its page, or an anchor of the home (`#id` on it, `/#id` elsewhere). */
export function entryHref(entry: NavEntry, onHome: boolean): string {
  if ("path" in entry) {
    return entry.path;
  }
  return onHome ? `#${entry.anchor}` : `/#${entry.anchor}`;
}
