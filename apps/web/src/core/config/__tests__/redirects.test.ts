import fs from "node:fs";
import path from "node:path";
import { PUBLIC_REDIRECTS } from "@/core/config/redirects";

const RETIRED = [
  "/docs/architecture",
  "/docs/self-hosting",
  "/docs/cli",
  "/docs/worker-protocol",
  "/docs/measured-runs",
  "/docs/packs",
  "/docs/api",
  "/docs/auth",
  "/open-source",
] as const;

const APP = path.join(process.cwd(), "src", "app");
const SERVED_DOCS: string[] = (
  JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "docs", "index.json"), "utf8")) as { slug: string }[]
).map((d) => d.slug);

/** A destination stays when a page file serves it or it is a doc still published. */
function stays(destination: string): boolean {
  const target = destination.split("#")[0] || "/";
  if (target === "/") {
    return true;
  }
  if (target.startsWith("/docs/")) {
    return SERVED_DOCS.includes(target.slice("/docs/".length));
  }
  return fs.existsSync(path.join(APP, target, "page.tsx"));
}

describe("redirects", () => {
  it("retired internals pages redirect to a page that stays", () => {
    for (const source of RETIRED) {
      const rule = PUBLIC_REDIRECTS.find((r) => r.source === source);
      expect(rule).toMatchObject({ source, permanent: true });
      expect(stays(rule!.destination)).toBe(true);
    }
    expect(fs.existsSync(path.join(APP, "open-source"))).toBe(false);
  });

  it("no redirect lands on a retired address", () => {
    for (const r of PUBLIC_REDIRECTS) {
      expect(RETIRED as readonly string[]).not.toContain(r.destination);
    }
  });
});
