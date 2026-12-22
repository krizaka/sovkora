import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { mergeMedia, mirrorToSovkora, readMoved } from "./sync-media.mjs";

test("an old file with its twin is compared and recorded under sites/sovkora with the same hash", () => {
  const { files, compared, unbacked } = mirrorToSovkora({
    "sites/orazaka/films/a.mp4": "abc1234567",
    "sites/sovkora/films/a.mp4": "abc1234567",
  });
  assert.deepEqual(files, { "sites/sovkora/films/a.mp4": "abc1234567" });
  assert.equal(compared, 1);
  assert.deepEqual(unbacked, []);
});

test("an old file with no recorded twin is listed, never invented", () => {
  const { files, compared, unbacked } = mirrorToSovkora({ "sites/orazaka/films/a.mp4": "abc1234567" });
  assert.deepEqual(files, {});
  assert.equal(compared, 0);
  assert.deepEqual(unbacked, ["sites/orazaka/films/a.mp4"]);
});

test("a twin that already exists with another hash stops the sync", () => {
  assert.throws(
    () => mirrorToSovkora({ "sites/orazaka/home/a.webp": "aaaaaaaaaa", "sites/sovkora/home/a.webp": "bbbbbbbbbb" }),
    /differs/,
  );
});

test("a twin with the same hash passes the check", () => {
  const { files, compared } = mirrorToSovkora({
    "sites/orazaka/home/a.webp": "aaaaaaaaaa",
    "sites/sovkora/home/a.webp": "aaaaaaaaaa",
  });
  assert.deepEqual(files, { "sites/sovkora/home/a.webp": "aaaaaaaaaa" });
  assert.equal(compared, 1);
});

const H1 = "a1a1a1a1a1";
const H2 = "b2b2b2b2b2";

test("mergeMedia compares each old key of the known file with its twin, drops it and counts it", () => {
  const { files, compared } = mergeMedia(
    { "sites/sovkora/home/a.webp": H1, "sites/sovkora/home/b.webp": H2 },
    { "sites/orazaka/home/a.webp": H1, "sites/sovkora/home/b.webp": H2 },
  );
  assert.deepEqual(files, { "sites/sovkora/home/a.webp": H1, "sites/sovkora/home/b.webp": H2 });
  assert.equal(
    Object.keys(files).some((k) => k.startsWith("sites/orazaka/")),
    false,
  );
  assert.equal(compared, 1);
});

test("mergeMedia counts an old file once when both the manifest and the known file hold it", () => {
  const { compared } = mergeMedia(
    { "sites/orazaka/home/a.webp": H1, "sites/sovkora/home/a.webp": H1 },
    { "sites/orazaka/home/a.webp": H1 },
  );
  assert.equal(compared, 1);
});

test("mergeMedia stops when an old key of the known file has no twin in the manifest", () => {
  assert.throws(
    () => mergeMedia({ "sites/sovkora/home/b.webp": H2 }, { "sites/orazaka/home/a.webp": H1 }),
    /no sites\/sovkora\/ twin/,
  );
});

test("mergeMedia stops when the twin of an old key has another hash", () => {
  assert.throws(
    () => mergeMedia({ "sites/sovkora/home/a.webp": H2 }, { "sites/orazaka/home/a.webp": H1 }),
    /same content hash/,
  );
});

test("mergeMedia refuses an old manifest entry with no recorded twin (unbacked)", () => {
  assert.throws(() => mergeMedia({ "sites/orazaka/home/a.webp": H1 }, {}), /no sites\/sovkora\/ copy recorded/);
});

test("mergeMedia refuses a known media the manifest has no upload for (unrecorded)", () => {
  assert.throws(
    () => mergeMedia({ "sites/sovkora/home/a.webp": H1 }, { "sites/sovkora/home/zz.webp": H2 }),
    /no matching upload/,
  );
});

test("mergeMedia refuses an empty result", () => {
  assert.throws(() => mergeMedia({}, {}), /no Sovkora media/);
});

test("mergeMedia records a new capture of an area and keeps the known ones", () => {
  const { files } = mergeMedia(
    { "sites/sovkora/home/a.webp": H1, "sites/sovkora/home/b.webp": H2 },
    { "sites/sovkora/home/a.webp": H1 },
  );
  assert.deepEqual(Object.keys(files), ["sites/sovkora/home/a.webp", "sites/sovkora/home/b.webp"]);
});

test("the old objects are never deleted by the sync (expand, then contract)", () => {
  const source = fs.readFileSync(fileURLToPath(new URL("./sync-media.mjs", import.meta.url)), "utf8");
  // The only file the script writes is the generated hash list; it holds no delete, no network call, no CDN client.
  assert.equal(/\b(unlink|unlinkSync|rmSync|rm|rmdir|rmdirSync)\s*\(/.test(source), false);
  assert.equal(/\bfetch\s*\(|DELETE|AccessKey|storage\.bunnycdn/.test(source), false);
  assert.equal(source.match(/writeFileSync\(/g)?.length, 1);
  // Merging never mutates the manifest it reads: the old objects stay recorded there, so an old URL keeps answering.
  const placed = { "sites/orazaka/home/a.webp": "a1a1a1a1a1", "sites/sovkora/home/a.webp": "a1a1a1a1a1" };
  const before = JSON.stringify(placed);
  mergeMedia(placed, {});
  assert.equal(JSON.stringify(placed), before);
});

test("mergeMedia keeps a known entry of another site that the manifest does not record (yomizaka)", () => {
  const { files } = mergeMedia(
    { "sites/sovkora/home/a.webp": H1 },
    { "sites/sovkora/home/a.webp": H1, "sites/yomizaka/video/x.mp4": "c3c3c3c3c3" },
  );
  assert.equal(files["sites/yomizaka/video/x.mp4"], "c3c3c3c3c3");
});

test("mergeMedia compares every frozen old copy with its twin and counts it", () => {
  const { compared } = mergeMedia(
    { "sites/sovkora/home/a.webp": H1, "sites/sovkora/home/b.webp": H2 },
    { "sites/sovkora/home/a.webp": H1 },
    { "sites/orazaka/home/a.webp": H1, "sites/orazaka/home/b.webp": H2 },
  );
  assert.equal(compared, 2);
});

test("mergeMedia stops when a frozen old copy has no twin in the manifest", () => {
  assert.throws(
    () => mergeMedia({ "sites/sovkora/home/a.webp": H1 }, {}, { "sites/orazaka/home/zz.webp": H2 }),
    /frozen old copies.*no sites\/sovkora\/ twin/,
  );
});

test("mergeMedia stops when the twin of a frozen old copy has another hash", () => {
  assert.throws(
    () => mergeMedia({ "sites/sovkora/home/a.webp": H2 }, {}, { "sites/orazaka/home/a.webp": H1 }),
    /frozen old copies.*same content hash/,
  );
});

test("readMoved returns the frozen old copies of the repository, each with its hash", () => {
  const moved = readMoved(fileURLToPath(new URL("..", import.meta.url)));
  const keys = Object.keys(moved);
  assert.ok(keys.length > 0);
  assert.ok(keys.every((k) => k.startsWith("sites/orazaka/")));
});
