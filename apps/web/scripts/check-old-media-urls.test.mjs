import assert from "node:assert/strict";
import { test } from "node:test";
import { assertSomeUrls, newUrls, notAnswering, oldUrls, parseSample } from "./check-old-media-urls.mjs";

const CDN = "https://cdn.example";

test("a URL that does not answer 200 is listed, one that fails to connect counts as 0", async () => {
  const answers = { a: 200, b: 404 };
  const failures = await notAnswering(["a", "b", "c"], async (url) => {
    if (url === "c") {
      throw new Error("down");
    }
    return answers[url];
  });
  assert.deepEqual(failures, ["404 b", "0 c"]);
});

test("every URL answering 200 gives no failure", async () => {
  assert.deepEqual(await notAnswering(["a"], async () => 200), []);
});

test("the old set comes from the old entries only, never from a film that never had an old copy", () => {
  const old = ["sites", "orazaka"].join("/");
  assert.deepEqual(oldUrls({ [`${old}/home/a.webp`]: "abc", "sites/sovkora/films/f.mp4": "def" }, CDN), [
    `${CDN}/${old}/home/a.abc.webp`,
  ]);
});

test("the new URLs, the ones visitors load, are checked too", () => {
  assert.deepEqual(newUrls({ "sites/sovkora/home/a.webp": "abc", "sites/yomizaka/video/x.mp4": "def" }, CDN), [
    `${CDN}/sites/sovkora/home/a.abc.webp`,
  ]);
});

test("a sample that is not a positive integer is refused", () => {
  for (const bad of [undefined, "abc", "0", "-1", "1.5"]) {
    assert.throws(() => parseSample(bad), /positive integer/);
  }
  assert.equal(parseSample("3"), 3);
});

test("a run that checks no URL is refused", () => {
  assert.throws(() => assertSomeUrls([]), /0 URLs/);
  assert.doesNotThrow(() => assertSomeUrls(["a"]));
});
