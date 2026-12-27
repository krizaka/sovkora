// node --test scripts/test — the dev core image follows the repositories it clones (no merge left unbuilt, no rebuild for nothing).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { decide, deployFailureCause, healthCheckDriftVerdict, repoHealthPaths, rollbackVerdict, staleSourceVerdict, schemaDriftVerdict } from "../dev-redeploy.mjs";

const manual = { created_at: "2026-10-27T10:47:33Z", cause: "manual", phase: "ACTIVE" };

test("a component merged after the last manual rebuild starts one, and says which", () => {
  const v = decide({ deployments: [manual], heads: { orazaka: "2026-10-26T00:00:00Z", "krizaka-billing": "2026-10-27T11:00:00Z" } });
  assert.deepEqual([v.redeploy, v.newer], [true, ["krizaka-billing"]]);
});

test("nothing newer: nothing starts", () => {
  assert.equal(decide({ deployments: [manual], heads: { orazaka: "2026-10-27T10:00:00Z" } }).redeploy, false);
});

test("web-client pushes do not count as a rebuild of core; only a manual deployment does", () => {
  const push = { created_at: "2026-10-27T12:00:00Z", cause: "commit 1 pushed to github.com/krizaka/orazaka-web-client/tree/main", phase: "ACTIVE" };
  assert.equal(decide({ deployments: [push, manual], heads: { x: "2026-10-27T11:00:00Z" } }).redeploy, true);
});

test("never while a deployment is building, and a failed manual one does not count as done", () => {
  assert.equal(decide({ deployments: [{ ...manual, phase: "BUILDING" }], heads: { x: "2030-01-01T00:00:00Z" } }).redeploy, false);
  assert.equal(decide({ deployments: [{ ...manual, phase: "ERROR" }, { ...manual, created_at: "2026-10-01T00:00:00Z" }], heads: { x: "2026-10-10T00:00:00Z" } }).redeploy, true);
});

test("rollbackVerdict fails loudly when the active deployment is an automated rollback (dev ran an old image on 2026-10-29)", () => {
  const failed = "17af0bc7-cfd0-4eed-9c6e-f655164e31cb";
  const v = rollbackVerdict([
    { id: "6f720fd8", created_at: "2026-10-29T13:52:22Z", cause: `automated rollback after failed deployment of "${failed}"`, phase: "ACTIVE" },
    { id: failed, created_at: "2026-10-29T13:31:43Z", cause: "manual", phase: "ERROR" },
  ]);
  assert.equal(v.ok, false);
  assert.match(v.message, /automated rollback/);
  assert.match(v.message, new RegExp(failed));
});

test("rollbackVerdict fails when a newer deployment errored, passes when the active one is the latest", () => {
  const active = { id: "a", created_at: "2026-10-29T10:00:00Z", cause: "manual", phase: "ACTIVE" };
  assert.equal(rollbackVerdict([{ id: "b", created_at: "2026-10-29T11:00:00Z", cause: "manual", phase: "ERROR" }, active]).ok, false);
  assert.equal(rollbackVerdict([active]).ok, true);
  assert.equal(rollbackVerdict([{ ...active, phase: "ERROR" }]).ok, false);
});

test("no active deployment while one is in progress is not a failure", () => {
  // Run 52022696790 (2026-12-26): between two deployments App Platform shows none as ACTIVE, and the check failed for no real fault.
  const v = rollbackVerdict([
    { id: "b", created_at: "2026-12-26T22:50:00Z", cause: "manual", phase: "DEPLOYING" },
    { id: "a", created_at: "2026-12-26T17:30:00Z", cause: "manual", phase: "SUPERSEDED" },
  ]);
  assert.equal(v.ok, true);
  assert.match(v.message, /no ACTIVE deployment while b is in progress.*next run/);
});

test("no active deployment at all is a failure", () => {
  assert.equal(rollbackVerdict([]).ok, false);
  assert.equal(rollbackVerdict([{ id: "a", created_at: "2026-12-26T17:30:00Z", cause: "manual", phase: "SUPERSEDED" }]).ok, false);
});

test("a rollback is still seen while a deployment is in progress", () => {
  const v = rollbackVerdict([
    { id: "b", created_at: "2026-12-26T22:50:00Z", cause: "manual", phase: "BUILDING" },
    { id: "a", created_at: "2026-12-26T17:30:00Z", cause: "automated rollback after failed deployment", phase: "ACTIVE" },
  ]);
  assert.equal(v.ok, false);
});

test("staleSourceVerdict fails when the newest deployment of core built a commit behind main (2026-11-01: three builds of the commit before the fix)", () => {
  const dep = (id, sha, phase = "ERROR") => ({ id, created_at: "2026-11-01T01:30:12Z", cause: "app spec updated", phase, services: [{ name: "web", source_commit_hash: "w" }, { name: "core", source_commit_hash: sha }] });
  const stale = staleSourceVerdict([dep("59596535", "157c5b9"), dep("old", "aaaaaaa", "ACTIVE")], "ea4a19c");
  assert.equal(stale.ok, false);
  assert.match(stale.message, /59596535.*157c5b9.*ea4a19c.*--force-rebuild/);
  assert.equal(staleSourceVerdict([dep("new", "ea4a19c", "ACTIVE")], "ea4a19c").ok, true);
});

test("staleSourceVerdict ignores a deployment still building and one without a recorded commit", () => {
  assert.equal(staleSourceVerdict([{ id: "b", phase: "BUILDING", services: [{ name: "core", source_commit_hash: "x" }] }], "ea4a19c").ok, true);
  assert.equal(staleSourceVerdict([{ id: "n", phase: "ACTIVE", services: [] }], "ea4a19c").ok, true);
});

test("a finished deployment whose core has no recorded commit is not judged stale", () => {
  const v = staleSourceVerdict([{ id: "d1", phase: "ACTIVE", services: [{ name: "core" }] }], "abcdef1234");
  assert.equal(v.ok, true);
});

test("staleSourceVerdict waits while a rebuild is in progress: the check right after create-deployment must not fail the run (2026-11-01)", () => {
  const core = (sha) => [{ name: "core", source_commit_hash: sha }];
  const v = staleSourceVerdict([{ id: "b", phase: "BUILDING", services: [] }, { id: "a", phase: "ACTIVE", services: core("e5b019e") }], "d2bc55f");
  assert.equal(v.ok, true);
  assert.match(v.message, /in progress/);
});

test("schemaDriftVerdict fails loudly on a missing column (dev billing, 2026-11-02, krizaka-internal#2255)", () => {
  const logs = [
    "core 2026-11-02T03:45:23Z [billing] org.postgresql.util.PSQLException: ERROR: column \"overage_credit_price_cents\" does not exist",
    "core 2026-11-02T03:45:24Z [billing] org.postgresql.util.PSQLException: ERROR: column \"overage_credit_price_cents\" does not exist",
    "core 2026-11-02T03:45:25Z [users] relation \"api_key\" is fine",
  ].join("\n");
  const v = schemaDriftVerdict(logs);
  assert.equal(v.ok, false);
  assert.match(v.message, /billing: column overage_credit_price_cents/);
});

test("schemaDriftVerdict is quiet on healthy logs", () => {
  assert.equal(schemaDriftVerdict("core [billing] Started BillingApplication in 9s").ok, true);
});

test("deployFailureCause names the service and the relation of a Flyway baseline that cannot adopt a pre-Flyway database (dev, 2026-11-03, krizaka-internal#2366)", () => {
  const logs = [
    '2026-11-04T03:15:28Z [job] ERROR 38 --- Migration of schema "public" to version "1 - job baseline" failed! Changes successfully rolled back.',
    '2026-11-04T03:15:28Z [job] Message    : ERROR: relation "orazaka_jobs" already exists',
    "2026-11-04T03:15:29Z [studio] Graceful shutdown complete",
  ].join("\n");
  const v = deployFailureCause(logs);
  assert.equal(v.found, true);
  assert.match(v.message, /job: Flyway baseline "1 - job baseline" failed, relation orazaka_jobs already exists/);
});

test("deployFailureCause is quiet when the deploy logs hold no migration failure", () => {
  assert.equal(deployFailureCause("[studio] Graceful shutdown complete").found, false);
});

const devSpec = () => readFileSync(new URL("../../infra/deploy/sovkora-dev.app.yaml", import.meta.url), "utf8");

test("repoHealthPaths reads each service's health path from the repository spec", () => {
  assert.deepEqual(repoHealthPaths(devSpec()), { core: "/healthz", "gpu-relay": "/health" });
});

test("repoHealthPaths ignores a component without a health check and anything outside services", () => {
  const yaml = ["name: x", "ingress:", "  rules:", "    - component:", "        name: core", "services:", "  - name: web", "    http_port: 8080", "  - name: core", "    health_check:", "      http_path: /healthz"].join("\n");
  assert.deepEqual(repoHealthPaths(yaml), { core: "/healthz" });
});

test("healthCheckDriftVerdict fails when the live spec probes another path than the repository (dev, 2026-12, krizaka-internal#5715)", () => {
  // The live core still probed /actuator/health on the edge's port; since sovkora#801 the edge answers it 404 ROUTE_NOT_FORWARDED,
  // so every redeploy failed its readiness probe and rolled back, while the repository spec said /healthz and was never applied.
  const live = { services: [{ name: "web" }, { name: "core", health_check: { http_path: "/actuator/health" } }, { name: "gpu-relay", health_check: { http_path: "/health" } }] };
  const v = healthCheckDriftVerdict(live, { core: "/healthz", "gpu-relay": "/health" });
  assert.equal(v.ok, false);
  assert.match(v.message, /core probes \/actuator\/health, the repository says \/healthz/);
  assert.match(v.message, /node scripts\/dev-deploy\.mjs apply sovkora-dev/);
});

test("healthCheckDriftVerdict passes when every live health path is the repository's", () => {
  const live = { services: [{ name: "core", health_check: { http_path: "/healthz" } }, { name: "gpu-relay", health_check: { http_path: "/health" } }] };
  assert.equal(healthCheckDriftVerdict(live, { core: "/healthz", "gpu-relay": "/health" }).ok, true);
});

test("healthCheckDriftVerdict fails when a service of the repository has no live health check", () => {
  const v = healthCheckDriftVerdict({ services: [{ name: "core" }] }, { core: "/healthz" });
  assert.equal(v.ok, false);
  assert.match(v.message, /core probes nothing/);
});
