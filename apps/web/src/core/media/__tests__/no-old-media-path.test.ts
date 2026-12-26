/**
 * @jest-environment node
 */
import fs from "node:fs";
import path from "node:path";
import { mediaPaths, mediaUrl } from "@/core/media/cdn";

const SRC = path.resolve(__dirname, "../../..");
const OLD_PATH = ["sites", "orazaka"].join("/");

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      return e.name === "node_modules" ? [] : sources(full);
    }
    // Every text file (css included); only the images and fonts are binary.
    return !/\.(png|jpe?g|webp|gif|ico|avif|woff2?|ttf|mp4|webm)$/i.test(e.name) &&
      !full.endsWith("no-old-media-path.test.ts")
      ? [full]
      : [];
  });
}

describe("media under the product's name (krizaka-internal#7455)", () => {
  it("names the old media path nowhere in apps/web/src", () => {
    const offenders = sources(SRC).filter((f) => fs.readFileSync(f, "utf8").includes(OLD_PATH));
    expect(offenders.map((f) => path.relative(SRC, f))).toEqual([]);
  });

  it("builds no media URL that contains the retired name", () => {
    const paths = mediaPaths("sites/");
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) {
      expect(mediaUrl(p).toLowerCase()).not.toContain("orazaka");
    }
  });
});
