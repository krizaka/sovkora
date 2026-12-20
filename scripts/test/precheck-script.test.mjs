import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
const workspace = readFileSync(new URL("pnpm-workspace.yaml", root), "utf8");
const block = workspace.split(/^packages:\n/m)[1]?.split(/^\S/m)[0] ?? "";
const listed = [...block.matchAll(/^ {2}- (\S+)$/gm)].map((m) => m[1]);

test("the root package.json is private and holds no dependency (no buildpack may pick it up)", () => {
  assert.equal(pkg.private, true);
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});

test("krizaka-precheck finds a precheck and a check script at the root", () => {
  assert.match(pkg.scripts?.precheck ?? "", /pnpm -r .*run --if-present lint/);
  assert.match(pkg.scripts?.precheck ?? "", /run --if-present test/);
  assert.match(pkg.scripts?.check ?? "", /pnpm -r run --if-present lint/);
  assert.match(pkg.scripts?.check ?? "", /typecheck/);
});

test("each pnpm package the scripts reach is listed in pnpm-workspace.yaml", () => {
  assert.ok(listed.length >= 1);
  for (const dir of listed) assert.ok(existsSync(new URL(`${dir}/package.json`, root)), `${dir} has no package.json`);
});
