#!/usr/bin/env node
/**
 * Expand, then contract (krizaka-internal#7455): asks the CDN, with a HEAD request, for the OLD-name copy of each media
 * recorded under `sites/sovkora/`, and fails unless every one answers 200 (the old objects are deleted by a later ticket).
 *
 *   node scripts/check-old-media-urls.mjs [--sample <n>]
 *
 * Needs the network: run it where the CDN is reachable and paste its last line in the PR.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OLD = ["sites", "orazaka"].join("/") + "/";
const NEW = "sites/sovkora/";

/** The old URL of a recorded file: `<cdn>/sites/<old>/<path>.<hash>.<ext>`. */
export function oldUrls(files, cdn) {
  return Object.entries(files)
    .filter(([key]) => key.startsWith(NEW))
    .map(([key, hash]) => {
      const old = OLD + key.slice(NEW.length);
      const dot = old.lastIndexOf(".");
      return `${cdn}/${old.slice(0, dot)}.${hash}${old.slice(dot)}`;
    });
}

/** HEAD each URL through `head` (injected); returns the ones that did not answer 200. */
export async function notAnswering(urls, head) {
  const failures = [];
  for (const url of urls) {
    const status = await head(url).catch(() => 0);
    if (status !== 200) {
      failures.push(`${status} ${url}`);
    }
  }
  return failures;
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const { files } = JSON.parse(fs.readFileSync(path.join(root, "src/core/media/media.generated.json"), "utf8"));
  let cdn = process.env.NEXT_PUBLIC_MEDIA_CDN_URL || "https://krizaka-assets.b-cdn.net";
  while (cdn.endsWith("/")) {
    cdn = cdn.slice(0, -1);
  }
  const at = process.argv.indexOf("--sample");
  const limit = at > 0 ? Number(process.argv[at + 1]) : Infinity;
  const urls = oldUrls(files, cdn).slice(0, limit);
  const failures = await notAnswering(urls, async (url) => (await fetch(url, { method: "HEAD" })).status);
  if (failures.length) {
    throw new Error(`${failures.length} of ${urls.length} old URLs do not answer 200:\n${failures.join("\n")}`);
  }
  process.stdout.write(`${urls.length} old URLs checked, all 200\n`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  await main();
}
