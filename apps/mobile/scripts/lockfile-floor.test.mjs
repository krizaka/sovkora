import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const lockfile = fs.readFileSync(new URL("../pnpm-lock.yaml", import.meta.url), "utf8");

/** The versions of a package the lockfile resolves, read from its `packages:` keys (`  name@1.2.3:`). */
function lockedVersions(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const keys = lockfile.matchAll(new RegExp(`^ {2}${escaped}@(\\d+\\.\\d+\\.\\d+)[^\\n]*:$`, "gm"));
  return [...new Set([...keys].map((m) => m[1]))];
}

const atLeast = (version, floor) => {
  const [a, b] = [version, floor].map((v) => v.split(".").map(Number));
  const i = a.findIndex((n, k) => n !== b[k]);
  return i === -1 || a[i] > b[i];
};

// GHSA-67qx-9g9r-35qr (getFeed) and GHSA-42h4-gpjh-8xhf (removeSubsets): domutils below 4.1.0, pulled by css-select
// through react-native-svg. domutils 4 is ESM-only and no longer has isTag, so css-select 7 (domutils ^4, css-what ^8,
// which also closes GHSA-2xp8-p559-r942, -4x64-245j-54h4, -9j36-46c5-8qff) moves with it. The floors are held by
// `overrides` in pnpm-workspace.yaml (pnpm 12 reads them only there).
// parse5 below 8.1.1 (GHSA-wp8c-jm64-5g84) comes with jsdom, the browser of the Jest tests.
const FLOORS = { domutils: "4.1.0", "css-select": "7.0.0", "css-what": "8.1.0", parse5: "8.1.1" };

test("the lockfile resolves no package below its patched floor", () => {
  for (const [name, floor] of Object.entries(FLOORS)) {
    const versions = lockedVersions(name);
    assert.ok(versions.length > 0, `${name} is no longer locked: drop its floor`);
    for (const version of versions) {
      assert.ok(version === floor || atLeast(version, floor), `${name}@${version} is below ${floor}`);
    }
  }
});

test("css-select and domutils still select, find and prune nodes together at their floors", async () => {
  const { Document, Element } = await import(require.resolve("domhandler"));
  const { selectAll } = await import(require.resolve("css-select"));
  const domutils = await import(require.resolve("domutils"));
  const el = (name, attribs, children = []) => {
    const node = new Element(name, attribs, children);
    for (const child of children) child.parent = node;
    return node;
  };
  const circle = el("circle", { class: "dot", fill: "red" });
  const group = el("g", { id: "marks" }, [circle, el("path", { class: "dot" }), el("rect", { class: "box" })]);
  const root = new Document([el("svg", { viewBox: "0 0 10 10" }, [group])]);

  const selected = selectAll("g#marks > .dot", root);
  assert.deepEqual(
    selected.map((n) => n.name),
    ["circle", "path"],
  );
  assert.equal(selectAll("svg > g > circle[fill=red]", root).length, 1);
  assert.equal(domutils.getElementById("marks", root.children), group);
  assert.deepEqual(domutils.removeSubsets([circle, group, root.children[0]]), [root.children[0]]);
});
