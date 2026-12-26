import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const lockfile = fs.readFileSync(new URL("../pnpm-lock.yaml", import.meta.url), "utf8");

// The first patched version of each package an override of apps/web/pnpm-workspace.yaml lifts. parse5 (GHSA-wp8c-jm64-5g84)
// comes only with jsdom, the browser of the Jest tests. The mobile app holds its own floors in the same way.
const FLOORS = { parse5: [8, 1, 1] };

/** The versions the lockfile resolves, read from its `packages:` keys (`  name@1.2.3:`). */
function lockedVersions(name) {
  const keys = lockfile.split("\n").filter((line) => line.startsWith(`  ${name}@`) && line.endsWith(":"));
  return [...new Set(keys.map((key) => key.slice(name.length + 3, -1).split("(")[0]))];
}

function isAtOrAbove(version, floor) {
  const parts = version.split(".").map(Number);
  const at = parts.findIndex((part, i) => part !== floor[i]);
  return at === -1 || parts[at] > floor[at];
}

test("the lockfile resolves no package below its patched floor", () => {
  for (const [name, floor] of Object.entries(FLOORS)) {
    const versions = lockedVersions(name);
    assert.ok(versions.length > 0, `${name} is no longer locked: drop its floor`);
    assert.deepEqual(
      versions.filter((version) => !isAtOrAbove(version, floor)),
      [],
      `${name} is below ${floor.join(".")}`,
    );
  }
});
