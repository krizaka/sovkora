import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeMedia, mirrorToSovkora } from "./sync-media.mjs";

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

test("mergeMedia stops when an old key of the known file has no twin in the manifest", () => {
  assert.throws(
    () => mergeMedia({ "sites/sovkora/home/b.webp": H2 }, { "sites/orazaka/home/a.webp": H1 }),
    /no sites\/sovkora\/ twin/,
  );
});

test("mergeMedia stops when the twin of an old key has another hash", () => {
  assert.throws(
    () => mergeMedia({ "sites/sovkora/home/a.webp": H2 }, { "sites/orazaka/home/a.webp": H1 }),
    /same sha-256/,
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
