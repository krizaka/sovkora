import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { PUBLIC_ROUTES } from "./public-routes.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const read = (file) => readFileSync(join(ROOT, file), "utf8");
const spec = read("infra/deploy/sovkora-www.app.yaml");
const workflow = read(".github/workflows/sovkora-www-apply.yml");
/** The spec without its comments: what App Platform reads. */
const keys = spec
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("#"))
  .join("\n");
/** The body of one job of the workflow. */
const job = (name) => workflow.split(new RegExp(`^  ${name}:`, "m"))[1]?.split(/^ {2}\S/m)[0] ?? "";

/** The spec of www.sovkora.com (krizaka-internal#4704) is held to the export it serves. */
describe("the spec of www.sovkora.com", () => {
  it("is one static site: no service, no job, no secret, no env", () => {
    assert.equal((keys.match(/^static_sites:/gm) ?? []).length, 1);
    assert.doesNotMatch(keys, /^(services|jobs|databases|workers):/m);
    assert.doesNotMatch(keys, /SECRET|password|token|apikey/i);
    assert.doesNotMatch(keys, /^\s*envs:/m);
  });

  it("updates the coming-soon app in place, so the app's previous deployment is the rollback", () => {
    assert.match(keys, /^name: sovkora-coming-soon$/m);
    assert.ok(spec.includes("ROLLBACK: the app's previous deployment"));
    assert.ok(workflow.includes("Rollback: the previous deployment of the app"));
  });

  it("builds main with build:public and check:public", () => {
    assert.match(keys, /repo: krizaka\/sovkora/);
    assert.match(keys, /branch: main/);
    assert.match(keys, /source_dir: \/apps\/web/);
    assert.match(keys, /build_command: pnpm build:public && pnpm check:public$/m);
    assert.match(keys, /output_dir: out-public$/m);
    const { scripts } = JSON.parse(read("apps/web/package.json"));
    assert.ok(scripts["build:public"] && scripts["check:public"]);
  });

  it("answers 404 with the export's page and names the index of `/`", () => {
    assert.match(keys, /error_document: 404\.html$/m);
    assert.match(keys, /index_document: index\.html$/m);
  });

  it("answers on www, the apex sent to www with a 308; routing is by prefix only", () => {
    assert.match(keys, /domain: www\.sovkora\.com\n\s+type: PRIMARY/);
    assert.match(keys, /domain: sovkora\.com\n\s+type: ALIAS/);
    assert.match(keys, /exact: sovkora\.com\n\s+redirect:\n\s+authority: www\.sovkora\.com\n\s+redirect_code: 308/);
    assert.match(keys, /prefix: \//);
    assert.doesNotMatch(keys, /^\s+exact: \//m);
  });

  it("holds no sign-up, sign-in or price route", () => {
    assert.deepEqual(
      PUBLIC_ROUTES.filter((route) => /sign-in|sign-up|login|register|pricing/.test(route)),
      [],
    );
  });
});

/** A merge applies nothing (krizaka-internal#6388): it opens an approval, and only the founder's account starts the job. */
describe("the workflow that applies it", () => {
  it("opens an approval issue on a push of the spec, and applies nothing in that job", () => {
    assert.match(workflow, /push:\n\s+branches: \[main\]\n\s+paths:\n\s+- infra\/deploy\/sovkora-www\.app\.yaml/);
    const ask = job("request-approval");
    assert.match(ask, /gh issue create/);
    assert.match(ask, /prod-approval/);
    assert.doesNotMatch(ask, /doctl/);
    assert.doesNotMatch(ask, /environment:/);
  });

  it("starts the apply job only on the founder's `approve` comment, in the prod environment", () => {
    const apply = job("apply-www");
    assert.match(apply, /github\.event_name == 'issue_comment'/);
    assert.match(apply, /github\.event\.comment\.user\.id == 7701298/);
    assert.match(apply, /github\.event\.comment\.body == 'approve'/);
    assert.match(apply, /github\.event\.issue\.user\.login == 'github-actions\[bot\]'/);
    assert.match(apply, /environment: prod/);
    assert.match(apply, /doctl apps update/);
    assert.equal((workflow.match(/doctl apps update/g) ?? []).length, 1);
  });

  it("never lets the comment reach a run step, and holds no token", () => {
    for (const line of workflow.split("\n")) {
      assert.doesNotMatch(line, /\$\{\{\s*github\.event\.(comment|issue\.title)/, "an event text in a line");
    }
    assert.match(workflow, /^permissions: \{\}$/m);
    assert.doesNotMatch(workflow, /dop_v1_/);
  });

  it("checks the live site is the export: `/` is the English home, /fr/sign-in is 404", () => {
    assert.match(workflow, /https:\/\/www\.sovkora\.com\/fr\/sign-in/);
    assert.match(workflow, /"\$signin" != 404/);
    assert.match(workflow, /<html lang="en"/);
  });
});
