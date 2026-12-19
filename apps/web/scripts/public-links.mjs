import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";

import { routeOf } from "./public-routes.mjs";

const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

/** The path of an address that points inside the site (`/fr/docs/#a` → `/fr/docs/`), or null: outside, protocol-relative, fragment-only or relative. */
export function internalTarget(href) {
  if (!href.startsWith("/") || href.startsWith("//")) {
    return null;
  }
  return href.split(/[?#]/)[0];
}

/** Every value of `attribute="…"` in a page. */
const valuesOf = (html, attribute) =>
  html
    .split(` ${attribute}="`)
    .slice(1)
    .map((rest) => rest.slice(0, Math.max(rest.indexOf('"'), 0)));

/** Whether the export holds what the path names: the file itself, its page folder or its `.html`. Never reads outside the export. */
function holds(dir, path) {
  const root = resolve(dir);
  const base = resolve(root, `.${decodeURIComponent(path)}`);
  if (base !== root && !base.startsWith(root + sep)) {
    return false;
  }
  const isFile = (candidate) => existsSync(candidate) && statSync(candidate).isFile();
  return isFile(base) || isFile(join(base, "index.html")) || isFile(`${base}.html`);
}

/** The internal addresses (`href`, `src`) of a page that the export does not hold, once each. */
function deadTargets(dir, html) {
  const targets = [...valuesOf(html, "href"), ...valuesOf(html, "src")].filter((v) => internalTarget(v) !== null);
  return [...new Set(targets)].filter((target) => !holds(dir, internalTarget(target)));
}

/**
 * The internal links (`href`) and sources (`src`) of the export's pages that the export does not hold (krizaka-internal#4625): the
 * page and the address, sorted, one message each.
 */
export function checkInternalLinks(dir) {
  const problems = [];
  for (const file of files(dir).filter((f) => f.endsWith(".html"))) {
    const route = routeOf(dir, file);
    for (const target of deadTargets(dir, readFileSync(file, "utf8"))) {
      problems.push(`dead internal link on ${route}: ${target}`);
    }
  }
  return problems.sort();
}
