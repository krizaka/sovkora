// The root pages of the public export (krizaka-internal#4704): `/` and the host's 404 page. App Platform routes by prefix only and the
// export holds one folder per language, so the root is a file of the export itself: the English home, and the English 404 page.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** The language `/` shows: the same page as its own home, English being the default of the sites. */
export const PUBLIC_ROOT_LOCALE = "en";

/** The origin of the public site: the root copy names its own home as the canonical page. */
export const PUBLIC_ORIGIN = "https://www.sovkora.com";

const CANONICAL_LINK = /<link rel="canonical"[^>]*>/;

/** The canonical link of the root copy: one page for search engines, the one of the English home. */
const rootCanonicalLink = () => `<link rel="canonical" href="${PUBLIC_ORIGIN}/${PUBLIC_ROOT_LOCALE}/">`;

/** The root page: the bytes of the English home, its canonical link pointing at `/en/`, so `/` and `/en/` are one page. */
export const rootPageFromHome = (homeHtml) =>
  CANONICAL_LINK.test(homeHtml)
    ? homeHtml.replace(CANONICAL_LINK, rootCanonicalLink())
    : homeHtml.replace("</head>", `${rootCanonicalLink()}</head>`);

/** Writes `index.html` and `404.html` at the root of a built export, from the English ones (a missing file throws). */
export function writeRootPages(out) {
  const home = readFileSync(join(out, PUBLIC_ROOT_LOCALE, "index.html"), "utf8");
  const notFound = readFileSync(join(out, PUBLIC_ROOT_LOCALE, "404.html"), "utf8");
  writeFileSync(join(out, "index.html"), rootPageFromHome(home));
  writeFileSync(join(out, "404.html"), notFound);
}
