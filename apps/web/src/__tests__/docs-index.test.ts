import fs from "node:fs";
import path from "node:path";
import { listPages, searchIndex, navItems } from "@/features/docs/utils/docs";
import { llmsText, llmsFullText, publicPaths } from "@/app/_seo/seo";

const RETIRED = ["architecture", "self-hosting", "cli", "worker-protocol", "measured-runs", "packs"] as const;
const DOCS = path.join(process.cwd(), "content", "docs");

describe("docs", () => {
  it("the docs index lists only served docs", () => {
    const slugs = listPages().map((d) => d.slug);
    for (const slug of RETIRED) {
      expect(slugs).not.toContain(slug);
      expect(searchIndex().map((e) => e.slug)).not.toContain(slug);
      expect(navItems().map((e) => e.slug)).not.toContain(slug);
      expect(publicPaths()).not.toContain(`/docs/${slug}`);
      expect(llmsText()).not.toContain(`/docs/${slug})`);
      expect(llmsFullText()).not.toContain(`/docs/${slug}\n`);
      expect(fs.existsSync(path.join(DOCS, `${slug}.md`))).toBe(false);
    }
    for (const d of listPages().filter((p) => p.file)) expect(fs.existsSync(path.join(DOCS, d.file!))).toBe(true);
    const sources = JSON.parse(fs.readFileSync(path.join(DOCS, "sources.json"), "utf8")) as Record<string, string>;
    for (const slug of RETIRED) expect(Object.values(sources)).not.toContain(slug);
  });
});
