/**
 * Guard: every `com.krizaka` version Sovkora imports must be published: in our Maven repository, or on Maven Central
 * for the releases older than it (krizaka-internal#3345). sovkora-parent names its parent (`krizaka-parent`) and imports the BOM
 * (`krizaka.version`); the BOM names one release per artifact. A version no repository carries makes `./mvnw install` fail
 * late, in the first module that needs it (orazaka#434: the kit's starters exist from 0.3.0, the BOM still said 0.2.0).
 * Pure functions + one fetcher, so the rule is unit-tested (scripts/test/krizaka-versions.test.mjs).
 */

/** XML without its comments (an unterminated one drops the rest). Scanned, not a regex: a pattern can leave a « <!-- » behind. */
export function stripComments(xml) {
  let out = "";
  let at = 0;
  for (let open = xml.indexOf("<!--"); open >= 0; open = xml.indexOf("<!--", at)) {
    out += xml.slice(at, open);
    const close = xml.indexOf("-->", open + 4);
    if (close < 0) return out;
    at = close + 3;
  }
  return out + xml.slice(at);
}

/** The project's own `<artifactId>` and `<version>` (a pom's `<parent>` and comments removed; version falls back to the parent's). */
export function projectCoordinates(pom) {
  const bare = stripComments(pom);
  const parent = /<parent>([\s\S]*?)<\/parent>/.exec(bare)?.[1] ?? "";
  // Only the project's direct children: nested blocks (dependencies, build, properties…) carry other versions.
  const own = bare.replace(/<(parent|dependencyManagement|dependencies|build|properties|profiles|modules|reporting|licenses|developers|scm|distributionManagement|repositories|pluginRepositories)>[\s\S]*?<\/\1>/g, "");
  const first = (xml, tag) => new RegExp(String.raw`<${tag}>\s*([^<\s]+)\s*</${tag}>`).exec(xml)?.[1] ?? null;
  return { artifactId: first(own, "artifactId"), version: first(own, "version") ?? first(parent, "version") };
}

/** `<name>value</name>` properties of a pom's `<properties>` block. */
export function properties(pom) {
  const block = /<properties>([\s\S]*?)<\/properties>/.exec(stripComments(pom))?.[1] ?? "";
  return Object.fromEntries([...block.matchAll(/<([\w.-]+)>([^<]*)<\/\1>/g)].map((m) => [m[1], m[2].trim()]));
}

/** Every `<dependencyManagement>` entry of a BOM: { group, artifactId, version } with `${…}` resolved from its properties. */
export function managed(bom) {
  const bare = stripComments(bom);
  const props = { ...properties(bare), "project.version": projectCoordinates(bom).version };
  const resolve = (v) => v.replace(/\$\{([^}]+)\}/g, (_, k) => props[k] ?? "");
  return [...bare.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)].flatMap((m) => {
    const g = /<groupId>\s*([^<\s]+)/.exec(m[1])?.[1];
    const a = /<artifactId>\s*([^<\s]+)/.exec(m[1])?.[1];
    const v = /<version>\s*([^<\s]+)/.exec(m[1])?.[1];
    return g === "com.krizaka" && a && v ? [{ group: g, artifactId: a, version: resolve(v) }] : [];
  });
}

/**
 * The versions to prove: [{ what, group, artifactId, version, reactor }] — `reactor` is the version at which the cloned
 * repositories build that artifact, or null when none does. Checked per ARTIFACT, not per repository: a release can
 * exist on Central and still lack an artifact a later one added (kit 0.2.0 has no krizaka-spring-boot-starter-app-config).
 * @param {{ bom: string, parent: string, built: Map<string,string> }} input
 *   bom / parent: pom texts of krizaka-bom and orazaka-parent; built: artifactId -> version the reactor builds it at.
 */
export function claims({ bom, parent, built = new Map() }) {
  const out = bom ? managed(bom).map((d) => ({ what: "krizaka-bom manages", ...d, reactor: built.get(d.artifactId) ?? null })) : [];
  const bomVersion = properties(parent)["krizaka.version"];
  if (bomVersion) {
    out.push({ what: "sovkora-parent krizaka.version imports", group: "com.krizaka", artifactId: "krizaka-bom", version: bomVersion, reactor: built.get("krizaka-bom") ?? null });
  }
  const parentVersion = parentOf(parent);
  if (parentVersion) {
    out.push({ what: "sovkora-parent inherits", group: "com.krizaka", artifactId: "krizaka-parent", version: parentVersion, reactor: null });
  }
  return out;
}

/** The version of `com.krizaka:krizaka-parent` a pom inherits, or null when it inherits something else. */
export function parentOf(pom) {
  const block = /<parent>([\s\S]*?)<\/parent>/.exec(stripComments(pom))?.[1] ?? "";
  if (!/<artifactId>\s*krizaka-parent\s*<\/artifactId>/.test(block)) return null;
  return /<version>\s*([^<\s]+)\s*<\/version>/.exec(block)?.[1] ?? null;
}

const MAVEN_CENTRAL = "https://repo1.maven.org/maven2";

/** Where Maven asks for com.krizaka, in its order: the repository sovkora-parent declares, then Maven Central (JAVA-004). */
export function repositories(parent) {
  const block = /<repositories>([\s\S]*?)<\/repositories>/.exec(stripComments(parent))?.[1] ?? "";
  const urls = [...block.matchAll(/<url>([^<]+)<\/url>/g)].map((m) => m[1].trim()).map((url) => (url.endsWith("/") ? url.slice(0, -1) : url));
  if (urls.length === 0) throw new Error("build/sovkora-parent/pom.xml declares no repository");
  return [...urls, MAVEN_CENTRAL];
}

/** The answers that mean « not here »: our store hides a missing file behind a 403. */
const ABSENT = new Set([403, 404]);

const pomUrl = (base, { group, artifactId, version }) => `${base}/${group.replaceAll(".", "/")}/${artifactId}/${version}/${artifactId}-${version}.pom`;

/**
 * The waits before each new ask of a pom a repository says it does not have. Central once answered 404 for krizaka-bom 0.12.0,
 * published eight days before, to one merge-group run while the pull-request run of the same commit got 200 (sovkora#786):
 * one 404 is not proof of absence. A version still absent after the last ask fails, so the rule keeps its teeth.
 */
const ASK_AGAIN_MS = [2_000, 6_000];
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Every repository asked once, in order: the first answer that carries the pom, or whether one could not be reached. */
async function askEach(coords, repos, init, fetchImpl) {
  let unreachable = false;
  for (const base of repos) {
    const res = await fetchImpl(pomUrl(base, coords), init).catch(() => null);
    if (res?.status === 200) return { res, unreachable: false };
    if (!ABSENT.has(res?.status)) unreachable = true;
  }
  return { res: null, unreachable };
}

/** The first answer that carries the pom; « not here » everywhere is asked again after each wait. */
async function find(coords, repos, init, fetchImpl, wait) {
  let answer = await askEach(coords, repos, init, fetchImpl);
  for (const ms of ASK_AGAIN_MS) {
    if (answer.res || answer.unreachable) break;
    await wait(ms);
    answer = await askEach(coords, repos, init, fetchImpl);
  }
  return answer;
}

/** The text of a pom on the first repository that carries it, or null when none does or none can be reached. */
export async function publishedPom(coords, repos, fetchImpl = fetch, wait = pause) {
  const { res } = await find(coords, repos, undefined, fetchImpl, wait);
  return res ? res.text() : null;
}

/** True when a repository carries the pom; false when every one keeps saying it is not there; null when one cannot be reached and none has it (never a failure). */
export async function onRepository(coords, repos, fetchImpl = fetch, wait = pause) {
  const { res, unreachable } = await find(coords, repos, { method: "HEAD" }, fetchImpl, wait);
  if (res) return true;
  return unreachable ? null : false;
}

/** The claims nobody provides: the reactor builds another version and no repository carries the one named. */
export async function unprovided(list, check) {
  const missing = [];
  for (const c of list) {
    if (c.reactor === c.version) continue;
    if ((await check(c)) === false) missing.push(c);
  }
  return missing;
}

export function explain(c, repos) {
  return `${c.what} ${c.group}:${c.artifactId}:${c.version}, which is on none of ${repos.join(", ")}. Name a krizaka-java release one of them carries (build/sovkora-parent/pom.xml).`;
}
