import assert from "node:assert/strict";
import { test } from "node:test";
import { notAnswering, oldUrls } from "./check-old-media-urls.mjs";

const CDN = "https://cdn.example";

test("the old URL of a recorded file keeps its hash and swaps only the site folder", () => {
  assert.deepEqual(oldUrls({ "sites/sovkora/home/a.webp": "abc", "sites/yomizaka/video/x.mp4": "def" }, CDN), [
    `${CDN}/${["sites", "orazaka"].join("/")}/home/a.abc.webp`,
  ]);
});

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
