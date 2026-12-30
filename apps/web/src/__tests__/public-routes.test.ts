/**
 * Epic krizaka/orazaka-web-client#231 — the public site is small: every item of the bar and the footer resolves, every
 * removed address answers 308 to a page that exists, and the sitemap lists only what is there.
 */
import fs from "node:fs";
import path from "node:path";
import { PUBLIC_REDIRECTS, REMOVED_PUBLIC, SIGNED_OUT_REDIRECTS } from "@/core/config/redirects";
import { packResult } from "@/features/landing/utils/pack-results";
import { NAV_ENTRIES, PACKS_PATH } from "@/features/landing/utils/site-nav";
import { findPage } from "@/features/docs/utils/docs";
import { splitLocalePrefix } from "@/core/i18n/locale-negotiation";
import { publicPaths, llmsText } from "@/app/_seo/seo";
import { JOURNEY_IDS } from "@/core/constants/docs-journeys";

const root = process.cwd();
const APP = path.join(root, "src", "app");
const isPage = (p: string) => fs.existsSync(path.join(APP, p, "page.tsx"));

/** A path resolves when a page file serves it, or it is a published doc. */
function resolves(address: string): boolean {
  const p = splitLocalePrefix(address).path;
  if (p === "/") return isPage("") || fs.existsSync(path.join(APP, "page.tsx"));
  if (p.startsWith("/docs/")) return Boolean(findPage(p.slice("/docs/".length))) || isPage(p);
  const [, pack] = /^\/catalogue\/([^/]+)$/.exec(p) ?? [];
  return isPage(p) || (isPage("catalogue/[pack]") && pack !== undefined && packResult(pack) !== undefined);
}

/** The ids the home declares (`id="studios"`, `<Section id="limits"`), what an `#anchor` must reach. */
function homeIds(): Set<string> {
  const dir = path.join(root, "src", "features", "landing", "components", "home");
  const sources = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), "utf8"));
  return new Set(sources.flatMap((s) => [...s.matchAll(/\bid="([a-z-]+)"/g)].map((m) => m[1])));
}

describe("the bar", () => {
  it.each(NAV_ENTRIES.map((e) => [e.id, e] as const))("entry %s resolves", (_id, e) => {
    expect("path" in e ? resolves(e.path) : homeIds().has(e.anchor)).toBe(true);
  });

  it("names the packs' page, which is in the sitemap", () => {
    expect(publicPaths()).toContain(PACKS_PATH);
  });
});

describe("the lean public site (#290)", () => {
  it("/docs/licensing answers 308 to the home, and the licence is no longer a published doc", () => {
    expect(PUBLIC_REDIRECTS.find((r) => r.source === "/docs/licensing")).toMatchObject({
      destination: "/",
      permanent: true,
    });
    expect(findPage("licensing")).toBeNull();
    expect(publicPaths()).not.toContain("/docs/licensing");
  });

  it("/contact answers 308 to krizaka.com/contact?topic=sovkora&source=sovkora-app", () => {
    expect(PUBLIC_REDIRECTS.find((r) => r.source === "/contact")).toMatchObject({
      destination: "https://www.krizaka.com/en/contact?topic=sovkora&source=sovkora-app",
      permanent: true,
    });
    expect(PUBLIC_REDIRECTS.find((r) => r.source === "/fr/contact")).toMatchObject({
      destination: "https://www.krizaka.com/fr/contact?topic=sovkora&source=sovkora-app",
    });
  });
});

describe("removed public addresses", () => {
  it.each(REMOVED_PUBLIC.map((r) => [r.source, r.destination] as const))(
    "%s answers 308 to %s, which exists",
    (source, destination) => {
      const rule = PUBLIC_REDIRECTS.find((r) => r.source === source);
      expect(rule?.permanent).toBe(true);
      const [target, hash] = destination.split("#");
      expect(resolves(target || "/")).toBe(true);
      if (hash) expect(homeIds().has(hash)).toBe(true);
      // The page itself is gone: a redirect to a page that still exists would hide a forgotten file.
      expect(isPage(source.replace(/\/:id$/, ""))).toBe(false);
    },
  );

  it("never redirects to another removed address", () => {
    const removed = new Set(REMOVED_PUBLIC.map((r) => r.source));
    for (const r of PUBLIC_REDIRECTS) expect(removed.has(r.destination.split("#")[0])).toBe(false);
  });
});

describe("the packs have a page of their own (krizaka-internal#3339)", () => {
  it.each(["fr", "en"])("/%s/packs answers 308 to the packs' page in the same language", (locale) => {
    const rule = PUBLIC_REDIRECTS.find((r) => r.source === `/${locale}/packs`);
    expect(rule).toMatchObject({ destination: `/${locale}${PACKS_PATH}`, permanent: true });
  });

  it("/packs is the signed-in Plan & packs: only a visitor without a session is sent to the page (308, by the proxy)", () => {
    expect(SIGNED_OUT_REDIRECTS).toEqual([{ source: "/packs", destination: PACKS_PATH }]);
    expect(isPage("(protected)/packs")).toBe(true);
  });

  it("are the catalogue page, in the sitemap and llms.txt; /docs/packs answers 308 to it", () => {
    expect(JOURNEY_IDS).not.toContain("packs");
    expect(publicPaths()).toContain(PACKS_PATH);
    expect(llmsText()).toContain(PACKS_PATH);
    expect(PUBLIC_REDIRECTS.find((r) => r.source === "/docs/packs")).toMatchObject({ destination: PACKS_PATH });
  });
});

describe("the sitemap", () => {
  it("lists only pages that exist, none removed", () => {
    for (const p of publicPaths()) expect(resolves(p)).toBe(true);
    const removed = REMOVED_PUBLIC.map((r) => r.source.replace(/\/:id$/, ""));
    for (const p of publicPaths()) expect(removed.some((r) => p === r || p.startsWith(`${r}/`))).toBe(false);
  });
});
