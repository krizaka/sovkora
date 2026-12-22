import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { mirrorToSovkora } from "./sync-media.mjs";

test("a file under the old name is recorded under sites/sovkora with the same hash", () => {
  const { files, checked } = mirrorToSovkora({ "sites/orazaka/films/a.mp4": "abc1234567" });
  assert.deepEqual(files, { "sites/sovkora/films/a.mp4": "abc1234567" });
  assert.equal(checked, 1);
});

test("a twin that already exists with another hash stops the sync", () => {
  assert.throws(
    () => mirrorToSovkora({ "sites/orazaka/home/a.webp": "aaaaaaaaaa", "sites/sovkora/home/a.webp": "bbbbbbbbbb" }),
    /differs/,
  );
});

test("a twin with the same hash passes the check", () => {
  const { files, checked } = mirrorToSovkora({
    "sites/orazaka/home/a.webp": "aaaaaaaaaa",
    "sites/sovkora/home/a.webp": "aaaaaaaaaa",
  });
  assert.deepEqual(files, { "sites/sovkora/home/a.webp": "aaaaaaaaaa" });
  assert.equal(checked, 1);
});

test("the old objects are never deleted by the sync (expand, then contract)", () => {
  assert.doesNotMatch(fs.readFileSync(new URL("./sync-media.mjs", import.meta.url), "utf8"), /unlink|rmSync|DELETE/);
});
