// node --test scripts/test — the one pnpm: the workspace root pins the version the apps pin and CI installs. The push precheck
// checks a changed lockfile with the pnpm main's ROOT package.json pins (pnpm 10 when it pins none), and pnpm 10 refuses the apps'
// lockfiles (overrides are read only from pnpm-workspace.yaml since pnpm 12): without the root pin no app lockfile can be pushed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const pin = (path) => JSON.parse(read(path)).packageManager;
const APPS = ["mobile", "cli", "desktop"]; // apps/web builds from its own folder (Dockerfile) and pins none

test("the root and the apps pin the pnpm CI installs", () => {
  const installed = [
    ...read(".github/workflows/ci.yml").matchAll(
      /npm install -g (pnpm@\d+\.\d+\.\d+)/g,
    ),
  ].map((m) => m[1]);
  assert.ok(installed.length > 0, "ci.yml no longer installs a pinned pnpm");
  const wanted = installed[0];
  assert.deepEqual(
    [...new Set(installed)],
    [wanted],
    "ci.yml installs two different pnpm versions",
  );
  assert.equal(
    pin("package.json"),
    wanted,
    "the root package.json packageManager",
  );
  for (const app of APPS)
    assert.equal(
      pin(`apps/${app}/package.json`),
      wanted,
      `apps/${app}/package.json packageManager`,
    );
});
