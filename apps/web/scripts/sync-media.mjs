#!/usr/bin/env node
/**
 * Writes `src/core/media/media.generated.json` — the content hashes of the media this site shows from the CDN
 * (the home captures, the mobile recordings and the "Made here" gallery under `sites/sovkora/`).
 *
 *   node scripts/sync-media.mjs <path to a krizaka-com checkout>
 *
 * Read from krizaka.com's `lib/cdn-manifest.json` (where `scripts/cdn-assets.mjs` records an upload), never typed.
 * The media live on Bunny, never here. Never hand-edit the output.
 *
 * Expand, then contract (krizaka-internal#7455): every file the CDN holds under the old code name is recorded under
 * `sites/sovkora/` with the SAME sha-256 (an object is content-addressed, a copy that differs stops the sync). The old
 * objects stay on the CDN so an old URL keeps answering; this script never deletes one (a later ticket does).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OLD = ["sites", "orazaka"].join("/") + "/";
const NEW = "sites/sovkora/";

/**
 * Moves each old-name entry to its `sites/sovkora/` twin, with the same hash. An old entry whose twin is not in
 * `entries` is not invented: it is listed in `unbacked` (the copy to the CDN has not been recorded).
 * @param {Record<string, string>} entries path → hash, both names allowed
 * @returns {{ files: Record<string, string>, compared: number, unbacked: string[] }} `compared` counts the old files whose hash was compared with an existing twin.
 */
export function mirrorToSovkora(entries) {
  const files = {};
  const unbacked = [];
  let compared = 0;
  for (const [key, hash] of Object.entries(entries)) {
    if (!key.startsWith(OLD)) {
      files[key] = hash;
      continue;
    }
    const twin = NEW + key.slice(OLD.length);
    if (!(twin in entries)) {
      unbacked.push(key);
      continue;
    }
    if (entries[twin] !== hash) {
      throw new Error(`${twin} differs from its old copy ${key} (${entries[twin]} ≠ ${hash})`);
    }
    compared += 1;
  }
  return { files, compared, unbacked };
}

/** Every product's clips: sites/<product>/{gallery-video,video}/<clip>.{mp4,webm}, <clip>-poster.webp. */
const VIDEO = /^sites\/[a-z]+\/(?:gallery-video|video)\/|^sites\/sovkora\/compare\//;
const AREAS = [
  "sites/sovkora/mobile/",
  "sites/sovkora/web/",
  "sites/sovkora/gallery/",
  "sites/sovkora/gallery-video/",
  "sites/sovkora/video/",
  "sites/sovkora/home/",
  "sites/sovkora/showcase/",
  "sites/sovkora/cinema/",
  "sites/sovkora/films/",
];

const sample = (keys) => keys.slice(0, 5).join(", ");

/**
 * The merge-and-check step. `placed` is the manifest (already in `sites/<site>/…` form), `known` is what this site
 * records today. Each old-name key of `known` is compared with its `sites/sovkora/` twin in the manifest (a missing
 * twin or another hash stops the sync) and then dropped; the rest of `known` is kept, and every kept entry must
 * match an upload of the manifest.
 * @param {Record<string, string>} placed
 * @param {Record<string, string>} known
 * @param {Record<string, string>} moved the frozen old copies (`scripts/moved-media.json`): each must have its twin with the same hash
 * @returns {{ files: Record<string, string>, compared: number }} `compared` counts the distinct old files whose twin was compared.
 */
export function mergeMedia(placed, known, moved = {}) {
  const { files: fresh, unbacked } = mirrorToSovkora(placed);
  if (unbacked.length) {
    throw new Error(
      `${unbacked.length} old files have no sites/sovkora/ copy recorded in the krizaka-com manifest (copy them to the CDN first): ${sample(unbacked)}…`,
    );
  }
  const oldKnown = Object.entries(known).filter(([k]) => k.startsWith(OLD));
  const kept = Object.fromEntries(Object.entries(known).filter(([k]) => !k.startsWith(OLD)));
  const twinProblems = [];
  for (const [key, hash] of oldKnown) {
    const twin = NEW + key.slice(OLD.length);
    if (placed[twin] !== hash) {
      twinProblems.push(`${key} → ${twin}`);
    }
  }
  if (twinProblems.length) {
    throw new Error(
      `${twinProblems.length} old copies have no sites/sovkora/ twin with the same content hash in the krizaka-com manifest: ${sample(twinProblems)}…`,
    );
  }
  const frozenProblems = Object.entries(moved)
    .filter(([key, hash]) => placed[NEW + key.slice(OLD.length)] !== hash)
    .map(([key]) => `${key} → ${NEW}${key.slice(OLD.length)}`);
  if (frozenProblems.length) {
    throw new Error(
      `${frozenProblems.length} frozen old copies have no sites/sovkora/ twin with the same content hash in the krizaka-com manifest: ${sample(frozenProblems)}…`,
    );
  }
  const keptFresh = Object.fromEntries(
    Object.entries(fresh).filter(([k]) => AREAS.some((a) => k.startsWith(a)) || VIDEO.test(k)),
  );
  const files = Object.fromEntries(Object.entries({ ...kept, ...keptFresh }).sort(([a], [b]) => a.localeCompare(b)));
  const unrecorded = Object.keys(files).filter((k) => k.startsWith(NEW) && placed[k] !== files[k]);
  if (unrecorded.length) {
    throw new Error(
      `${unrecorded.length} media have no matching upload in the krizaka-com manifest (copy them to the CDN and record them first): ${sample(unrecorded)}…`,
    );
  }
  if (!Object.keys(files).length) {
    throw new Error("no Sovkora media in the manifest");
  }
  // Every old key of either side was compared above (or the sync stopped): a file the two sides hold counts once.
  const compared = new Set([
    ...Object.keys(placed).filter((k) => k.startsWith(OLD)),
    ...oldKnown.map(([k]) => k),
    ...Object.keys(moved),
  ]);
  return { files, compared: compared.size };
}

/** The frozen old copies (`scripts/moved-media.json`): old path → hash. */
export function readMoved(root) {
  return JSON.parse(fs.readFileSync(path.join(root, "scripts/moved-media.json"), "utf8")).files;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const site = process.argv[2];
  if (!site) {
    console.error("usage: node scripts/sync-media.mjs <krizaka-com checkout>");
    process.exit(1);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(site, "lib/cdn-manifest.json"), "utf8"));
  const out = path.join(root, "src/core/media/media.generated.json");
  const known = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")).files : {};
  // The manifest records the logical path (`products/<site>/…`), which lands in layout v2 as `sites/<site>/…` (ADR-014).
  const placed = Object.fromEntries(
    Object.entries(manifest.files).map(([k, hash]) => [k.replace(/^products\//, "sites/"), hash]),
  );
  const moved = readMoved(root);
  const { files, compared } = mergeMedia(placed, known, moved);
  fs.writeFileSync(out, `${JSON.stringify({ files }, null, 2)}\n`);
  process.stdout.write(
    `${Object.keys(files).length} media recorded; ${compared} old copies compared, same content hash\n`,
  );
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  main();
}
