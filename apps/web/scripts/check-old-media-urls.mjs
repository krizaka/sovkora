#!/usr/bin/env node
/**
 * Expand, then contract (krizaka-internal#7455): asks the CDN, with a HEAD request, for each OLD-name copy recorded on the base
 * branch and for each file now recorded under `sites/sovkora/`, and fails unless every one answers 200 (the old objects are deleted by a later ticket).
 *
 *   node scripts/check-old-media-urls.mjs [--base <ref>] [--sample <n>]
 *
 * Needs the network: run it where the CDN is reachable and paste its last line in the PR.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OLD = ["sites", "orazaka"].join("/") + "/";
const NEW = "sites/sovkora/";

/** `<cdn>/<path>.<hash>.<ext>` of a recorded key. */
function urlOf(cdn, key, hash) {
  const dot = key.lastIndexOf(".");
  return `${cdn}/${key.slice(0, dot)}.${hash}${key.slice(dot)}`;
}

/** The URLs of the OLD entries only (`base` is the file as recorded before the move): a new film never had an old copy. */
export function oldUrls(base, cdn) {
  return Object.entries(base)
    .filter(([key]) => key.startsWith(OLD))
    .map(([key, hash]) => urlOf(cdn, key, hash));
}

/** The URLs visitors load: every file recorded under `sites/sovkora/`. */
export function newUrls(files, cdn) {
  return Object.entries(files)
    .filter(([key]) => key.startsWith(NEW))
    .map(([key, hash]) => urlOf(cdn, key, hash));
}

/** `--sample` must be a positive integer: a NaN would slice to nothing and print a false green. */
export function parseSample(raw) {
  const n = Number(raw);
  if (raw === undefined || !Number.isInteger(n) || n < 1) {
    throw new Error(`--sample needs a positive integer, got ${raw}`);
  }
  return n;
}

/**
 * Each set must hold a URL: a run with no old copy proves nothing for the old URLs (the base after the move records none: give the
 * `--base` the move started from), one with no new URL proves nothing for what visitors load.
 * @param {{ old: string[], fresh: string[] }} sets
 */
export function assertBothSets({ old, fresh }) {
  if (old.length === 0) {
    throw new Error("0 old URLs on the base: no old copy would be checked (give --base the commit before the move)");
  }
  if (fresh.length === 0) {
    throw new Error("0 new URLs under sites/sovkora/: no URL visitors load would be checked");
  }
}

/** The first `limit` URLs of each set: a sample always checks old copies and new URLs. */
export function sampleEach({ old, fresh }, limit) {
  return { old: old.slice(0, limit), fresh: fresh.slice(0, limit) };
}

/** The last line of a green run, the two counts apart. */
export function summary({ old, fresh }) {
  return `${old.length} old URLs and ${fresh.length} new URLs checked, all 200`;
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
  // The old entries are the ones the base branch recorded: `git show <base>:<file>`.
  const base = process.argv.includes("--base") ? process.argv[process.argv.indexOf("--base") + 1] : "origin/main";
  const recorded = execFileSync("/usr/bin/git", ["show", `${base}:apps/web/src/core/media/media.generated.json`], {
    cwd: root,
    encoding: "utf8",
  });
  let cdn = process.env.NEXT_PUBLIC_MEDIA_CDN_URL || "https://krizaka-assets.b-cdn.net";
  while (cdn.endsWith("/")) {
    cdn = cdn.slice(0, -1);
  }
  const at = process.argv.indexOf("--sample");
  const limit = at > 0 ? parseSample(process.argv[at + 1]) : Infinity;
  const all = { old: oldUrls(JSON.parse(recorded).files, cdn), fresh: newUrls(files, cdn) };
  assertBothSets(all);
  const sets = sampleEach(all, limit);
  const urls = [...sets.old, ...sets.fresh];
  const failures = await notAnswering(urls, async (url) => (await fetch(url, { method: "HEAD" })).status);
  if (failures.length) {
    throw new Error(`${failures.length} of ${urls.length} URLs do not answer 200:\n${failures.join("\n")}`);
  }
  process.stdout.write(`${summary(sets)}\n`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  await main();
}
