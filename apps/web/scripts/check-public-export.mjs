// The export check of the public build (krizaka-internal#4625): the routes against scripts/public-routes.mjs, then the
// shared guard of @krizaka/config (`krizaka-export-guard`, krizaka-internal#4623) for everything the pages carry.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { auditHtml, auditLlms, auditRobots } from "./check-seo-family.mjs";
import { checkInternalLinks } from "./public-links.mjs";
import { PUBLIC_ORIGIN } from "./public-root.mjs";
import { PUBLIC_LOCALES, PUBLIC_ROUTES, routeOf, secondVersions } from "./public-routes.mjs";
import { SEO_FILES, pageFile, publicUrl, sitemapUrls } from "./public-seo.mjs";

/**
 * HTML that is not a route: the static host's 404 page of each language (Next writes it twice), and the two root files of
 * the export, `/` (the English home itself) and `/404` (the English 404 page) (krizaka-internal#4704).
 */
const NOT_ROUTES = new Set([
  "/",
  "/404",
  ...PUBLIC_LOCALES.flatMap((locale) => [`/${locale}/404`, `/${locale}/_not-found`]),
]);

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

export { routeOf };

/** The route problems of an export folder (empty = it holds exactly the public routes). */
export function checkRoutes(dir) {
  const found = files(dir)
    .filter((f) => f.endsWith(".html"))
    .map((f) => routeOf(dir, f))
    .filter((r) => !NOT_ROUTES.has(r));
  const problems = [];
  for (const route of found) {
    if (!PUBLIC_ROUTES.includes(route)) {
      problems.push(`route outside the public list: ${route}`);
    }
  }
  for (const route of PUBLIC_ROUTES) {
    if (!found.includes(route)) {
      problems.push(`missing public route: ${route}`);
    }
  }
  return problems;
}

const htmlPages = (dir) => files(dir).filter((f) => f.endsWith(".html"));

/** The page's route, for a message: `/fr/docs`. */
const pageName = (dir, file) => routeOf(dir, file);

/** An `href` that names a pricing route (`/fr/pricing/`, `/en/pricing#plans`): a path segment, never a word inside another. */
const isPricingHref = (href) => href.split(/[?#]/)[0].split("/").includes("pricing");

/** Every `href="…"` value of a page. */
const hrefsOf = (html) =>
  html
    .split('href="')
    .slice(1)
    .map((rest) => rest.slice(0, Math.max(rest.indexOf('"'), 0)));

/**
 * The pages that link to a pricing route (krizaka-internal#7321): the export holds no pricing page, so a link to one is a dead
 * link and a hint that a price exists. Sorted, one message per link and page.
 */
export function checkPricingLinks(dir) {
  const problems = [];
  for (const file of htmlPages(dir)) {
    for (const href of new Set(hrefsOf(readFileSync(file, "utf8")).filter(isPricingHref))) {
      problems.push(`link to a pricing route on ${pageName(dir, file)}: ${href}`);
    }
  }
  return problems.sort();
}

/** The text a visitor reads: the HTML without its tags, scripts and styles. */
export function visibleText(html) {
  const [first, ...tags] = html.split("<");
  const out = [first];
  let hidden = false;
  for (const part of tags) {
    const end = part.indexOf(">");
    if (end < 0) {
      continue;
    }
    const name = part.slice(0, end).trim().toLowerCase().replace("/", "").split(" ")[0];
    if (name === "script" || name === "style") {
      hidden = !part.startsWith("/");
    } else if (!hidden) {
      out.push(part.slice(end + 1));
    }
  }
  return out.join(" ").replaceAll("&nbsp;", " ").replaceAll("\u00a0", " ").replaceAll("\u202f", " ");
}

const isDigit = (char) => char >= "0" && char <= "9";
const isSeparator = (char) => char === "." || char === ",";

/** The number written right after a `$` (`9.99`: digits, a separator, two digits), or "". */
function amountAfter(text, at) {
  let end = at;
  while (text[end] === " ") {
    end++;
  }
  const start = end;
  while (isDigit(text[end])) {
    end++;
  }
  const cents = isSeparator(text[end]) && isDigit(text[end + 1]) && isDigit(text[end + 2]) && !isDigit(text[end + 3]);
  return end > start && cents ? text.slice(start, end + 3) : "";
}

/** The number written right before a `$` (`9,99 $`), or "". */
function amountBefore(text, at) {
  let end = at;
  while (text[end - 1] === " ") {
    end--;
  }
  let start = end;
  while (isDigit(text[start - 1]) || isSeparator(text[start - 1])) {
    start--;
  }
  const number = text.slice(start, end);
  const cents = number.length >= 4 && isSeparator(number[number.length - 3]) && isDigit(number[0]);
  return cents ? number : "";
}

/** The money amounts with cents of a text (`9,99 $`, `$9.99`): a plain number, a version or a script's data is not one. */
export function amountsIn(text) {
  const found = [];
  for (let at = text.indexOf("$"); at >= 0; at = text.indexOf("$", at + 1)) {
    const after = amountAfter(text, at + 1);
    const before = amountBefore(text, at);
    if (after) {
      found.push(`$${after}`);
    } else if (before) {
      found.push(`${before} $`);
    }
  }
  return found;
}

/** The pages that carry an amount (krizaka-internal#7321): until sign-ups open the public site shows no price. */
export function checkAmounts(dir) {
  const problems = [];
  for (const file of htmlPages(dir)) {
    for (const amount of new Set(amountsIn(visibleText(readFileSync(file, "utf8"))))) {
      problems.push(`amount on ${pageName(dir, file)}: ${amount}`);
    }
  }
  return problems.sort();
}

/** The claims the product does not make today (`content/retired-claims.json`, krizaka-internal#7446), read once. */
export const RETIRED_CLAIMS = JSON.parse(
  readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../content/retired-claims.json"), "utf8"),
).claims;

/** The `content` of every `<meta …>` of a page: what a search result or a shared link says. */
function metaContents(html) {
  return html
    .split("<meta")
    .slice(1)
    .map((rest) => rest.slice(0, Math.max(rest.indexOf(">"), 0)))
    .flatMap((tag) => tag.split('content="').slice(1, 2))
    .map((rest) => rest.slice(0, Math.max(rest.indexOf('"'), 0)));
}

/** What a page says, visible text and meta tags, lower-cased, apostrophes plain and spaces single: the form the phrases are written in. */
export function saidOn(html) {
  return [visibleText(html), ...metaContents(html)]
    .join(" ")
    .toLowerCase()
    .replaceAll("&#x27;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'")
    .replaceAll("\u2019", "'")
    .split(/\s+/)
    .join(" ");
}

/** The pages that make a retired claim: one message per page, claim and phrase, sorted. */
export function checkRetiredClaims(dir, claims = RETIRED_CLAIMS) {
  return htmlPages(dir)
    .flatMap((file) => retiredClaimsOf(pageName(dir, file), saidOn(readFileSync(file, "utf8")), claims))
    .sort();
}

/** The retired claims one page makes, one message per claim and phrase. */
function retiredClaimsOf(page, said, claims) {
  return claims.flatMap(({ id, phrases }) =>
    phrases.filter((p) => said.includes(p)).map((phrase) => `retired claim on ${page} (${id}): ${phrase}`),
  );
}

const isCreditWord = (word) => word.startsWith("credit") || word.startsWith("crédit");
const isCount = (word) => word.length > 0 && isDigit(word[0]) && [...word].every((c) => isDigit(c) || isSeparator(c));

/** The credit amounts of a text (`200 credits`, `1,200 crédits`): a number right before the word. */
export function creditAmountsIn(text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return words.flatMap((word, at) =>
    at > 0 && isCreditWord(word) && isCount(words[at - 1]) ? [`${words[at - 1]} ${word}`] : [],
  );
}

/** The pages that show a credit amount (krizaka-internal#7446): nothing is for sale, so no page counts credits. */
export function checkCreditAmounts(dir) {
  const problems = [];
  for (const file of htmlPages(dir)) {
    for (const amount of new Set(creditAmountsIn(visibleText(readFileSync(file, "utf8"))))) {
      problems.push(`credit amount on ${pageName(dir, file)}: ${amount}`);
    }
  }
  return problems.sort();
}

/** The attributes that carry a media URL (krizaka-internal#7455). */
const MEDIA_ATTRIBUTES = ["src", "href", "srcset", "poster"];
/** The retired code name, written in two parts so this file never holds it whole. */
const OLD_MEDIA_NAME = ["ora", "zaka"].join("");
/** The old media folder of the CDN: the public media live under sites/sovkora/. */
const OLD_MEDIA_PATH = `sites/${OLD_MEDIA_NAME}`;
/** The files of an export a browser reads as text: the pages, their payloads, the styles, the scripts. */
const TEXT_FILE = /\.(html|txt|css|js|json)$/;
/** The characters that end a URL in a page, an inline payload, a style or a script. */
const URL_END = new Set(['"', "'", "`", "(", ")", "<", ">", ",", "\\", " ", "\n", "\t"]);

/** The values of every `<attr>="…"` of a page. */
function attributeValues(html, attr) {
  return html
    .split(` ${attr}="`)
    .slice(1)
    .map((rest) => rest.slice(0, Math.max(rest.indexOf('"'), 0)));
}

/** The URL that holds the character at `at`: from the URL end before it to the one after it. */
function urlAround(text, at) {
  let start = at;
  while (start > 0 && !URL_END.has(text[start - 1])) {
    start -= 1;
  }
  let end = at;
  while (end < text.length && !URL_END.has(text[end])) {
    end += 1;
  }
  return text.slice(start, end);
}

/** Every URL of a text that holds the old media folder, in any case and any quoting (an attribute, a payload, a style `url()`). */
function oldMediaUrls(text) {
  const lower = text.toLowerCase();
  const found = [];
  for (
    let at = lower.indexOf(OLD_MEDIA_PATH);
    at >= 0;
    at = lower.indexOf(OLD_MEDIA_PATH, at + OLD_MEDIA_PATH.length)
  ) {
    found.push(urlAround(text, at));
  }
  return found;
}

/** The media attributes of a page that name the old code name outside the old folder (`oldMediaUrls` reports those). */
function namedInAttributes(html) {
  return MEDIA_ATTRIBUTES.flatMap((attr) => attributeValues(html, attr)).filter((v) => {
    const value = v.toLowerCase();
    return value.includes(OLD_MEDIA_NAME) && !value.includes(OLD_MEDIA_PATH);
  });
}

/** The media URLs of the export that still name the old code name: every text file is read whole, the pages' media attributes too. */
export function checkMediaPaths(dir) {
  const problems = [];
  for (const file of files(dir).filter((f) => TEXT_FILE.test(f))) {
    const text = readFileSync(file, "utf8");
    const page = file.endsWith(".html");
    const where = page ? pageName(dir, file) : relative(dir, file).replaceAll("\\", "/");
    for (const url of new Set([...oldMediaUrls(text), ...(page ? namedInAttributes(text) : [])])) {
      problems.push(`old media path on ${where}: ${url}`);
    }
  }
  return problems.sort();
}

/** What the public home must hold in its HTML, before any script runs (krizaka-internal#3339): its sections, by their id. */
export const HOME_SECTIONS = ["studios", "apps", "at-work", "limits", "contact"];
/** What its HTML must not carry anywhere, its inline payload included: a link to the code, an e-mail address, the retired name. */
const NOT_ON_THE_HOME = ["github.com", "mailto:", OLD_MEDIA_NAME];
/** What its markup must not carry: a block already hidden, that waits for a script to appear. `data-reveal` alone hides nothing (UI-013). */
const HIDDEN_BLOCKS = ["data-unseen", "opacity:0"];

/** The problems of the public home of each language: a section missing from its HTML, or something a visitor must not find there. */
export function checkHome(dir) {
  // A home that is not there is named by `checkRoutes`.
  const built = PUBLIC_LOCALES.filter((locale) => existsSync(join(dir, locale, "index.html")));
  return built.flatMap((locale) => {
    const html = readFileSync(join(dir, locale, "index.html"), "utf8").toLowerCase();
    // The layout's <noscript> rule, and the payload that repeats it, name the reveal attribute only to undo it.
    const markup = without(without(html, "noscript"), "script");
    const missing = HOME_SECTIONS.filter((id) => !markup.includes(`id="${id}"`)).map((id) => `missing section: ${id}`);
    const present = [
      ...NOT_ON_THE_HOME.filter((text) => html.includes(text)),
      ...HIDDEN_BLOCKS.filter((text) => markup.includes(text)),
    ];
    return [...missing, ...present.map((text) => `not allowed: ${text}`)].map((said) => `/${locale} ${said}`);
  });
}

/** A page without its `<tag>` blocks. */
function without(html, tag) {
  const [first, ...rest] = html.split(`<${tag}`);
  return [first, ...rest.map((part) => part.slice(Math.max(part.indexOf(`</${tag}>`), 0)))].join("");
}

/** The sitemap lists the exported pages, all of them and nothing else. */
function checkSitemap(xml) {
  const listed = sitemapUrls(xml);
  const expected = PUBLIC_ROUTES.map(publicUrl);
  return [
    ...expected.filter((url) => !listed.includes(url)).map((url) => `sitemap.xml: ${url} is not listed`),
    ...listed.filter((url) => !expected.includes(url)).map((url) => `sitemap.xml: ${url} is not an exported page`),
  ];
}

/** The pictures a page names for a shared link (`og:image`). */
const shareImagesOf = (html) =>
  html
    .split('<meta property="og:image" content="')
    .slice(1)
    .map((rest) => rest.slice(0, Math.max(rest.indexOf('"'), 0)));

/** A picture of the public site that the export holds: any other address shows nothing on a shared link. */
const isHeld = (dir, src) => src.startsWith(`${PUBLIC_ORIGIN}/`) && existsSync(join(dir, new URL(src).pathname));

/** What one exported page owes a search engine: the family's rules, and a share picture the export holds. */
function checkSeoPage(dir, route) {
  const file = pageFile(dir, route);
  if (!existsSync(file)) {
    return [];
  }
  const html = readFileSync(file, "utf8");
  return [
    ...auditHtml(html, `${route}/`, { host: PUBLIC_ORIGIN }).map((problem) => `${route}: ${problem}`),
    ...shareImagesOf(html)
      .filter((src) => !isHeld(dir, src))
      .map((src) => `${route}: og:image is not a file of the export: ${src}`),
  ];
}

/**
 * The family's daily SEO check, run on the built export before it is served (krizaka-internal#7443): the three files at the root, then every page.
 * The sitemap is held to the exact list of pages; the family's own sitemap rule still asks for a date we do not have (krizaka-internal#8585).
 */
export function checkSeoFamily(dir) {
  const read = (name) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), "utf8") : undefined);
  const audits = {
    "robots.txt": (text) => auditRobots(text, { host: PUBLIC_ORIGIN }),
    "sitemap.xml": checkSitemap,
    "llms.txt": (text) => auditLlms(text, { host: PUBLIC_ORIGIN }),
  };
  return [
    ...SEO_FILES.flatMap((name) => {
      const text = read(name);
      return text === undefined ? [`missing file at the root of the export: ${name}`] : audits[name](text);
    }),
    ...PUBLIC_ROUTES.flatMap((route) => checkSeoPage(dir, route)),
  ];
}

/** The export folder named on the command line, bounded to the app: a path that leaves it is refused, never read. */
export function exportDirOf(arg, appDir) {
  const dir = resolve(appDir, arg ?? "out-public");
  const rel = relative(appDir, dir);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error(`export folder outside the app: ${arg}`);
  }
  return dir;
}

/** The shared guard's bin, in the app's dependencies: run by this node, never looked up on the PATH. */
export const GUARD_BIN = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../node_modules/@krizaka/config/bin/krizaka-export-guard.mjs",
);

/**
 * The argv of `krizaka-export-guard` for Sovkora: its status and the retired code names come from @krizaka/org (the bin cannot
 * import that ESM-only package itself). No amount is allowed: the product is in development, nothing is for sale.
 */
export function guardArgs(dir, orgModule) {
  // The folder is a path inside the app, never an option: only path characters, and `./` in front so a name never reads as a flag.
  if (!/^[\w.][\w.-]*(?:\/[\w.-]+)*$/.test(dir)) {
    throw new Error(`export folder is not a plain relative path: ${dir}`);
  }
  const status = orgModule.org.products.find((p) => p.id === "sovkora")?.status;
  if (!status) {
    throw new Error("sovkora has no status in @krizaka/org");
  }
  const codeNames = Object.keys(orgModule.CODE_NAMES).flatMap((name) => ["--code-name", name]);
  return [`./${dir}`, "--product", "sovkora", "--status", status, ...codeNames];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const appDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const dir = exportDirOf(process.argv[2], appDir);
  const problems = [
    ...secondVersions(),
    ...checkRoutes(dir),
    ...checkPricingLinks(dir),
    ...checkInternalLinks(dir),
    ...checkAmounts(dir),
    ...checkRetiredClaims(dir),
    ...checkHome(dir),
    ...checkCreditAmounts(dir),
    ...checkMediaPaths(dir),
    ...checkSeoFamily(dir),
  ];
  if (problems.length) {
    console.error(problems.map((p) => `✗ ${p}`).join("\n"));
    process.exit(1);
  }
  const org = await import("@krizaka/org");
  // The bin reads a folder inside its working directory: the app.
  const run = spawnSync(process.execPath, [GUARD_BIN, ...guardArgs(relative(appDir, dir), org)], {
    cwd: appDir,
    stdio: "inherit",
  });
  process.exit(run.status ?? 1);
}
