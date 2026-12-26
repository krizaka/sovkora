import { PUBLIC_DOCS, PUBLIC_LOCALES } from "./public-routes.mjs";

/** The widths (phone, desktop) and colour schemes every page is captured in (krizaka-internal#4625). */
export const CAPTURE_WIDTHS = [390, 1440];
export const CAPTURE_SCHEMES = ["light", "dark"];

/** The pages captured under `/<locale>`: the home, the packs, the docs index, one docs page and the privacy page. */
const CAPTURED_PAGES = ["", "catalogue", "docs", `docs/${PUBLIC_DOCS[0]}`, "privacy"];

/** Every combination of one item from each list, in order. */
const product = (lists) =>
  lists.reduce((rows, list) => rows.flatMap((row) => list.map((item) => [...row, item])), [[]]);

const routeOf = (locale, page) => (page ? `/${locale}/${page}` : `/${locale}`);

/** Every capture: one per page, language, width and scheme, in a stable order. */
export function captureList() {
  return product([PUBLIC_LOCALES, CAPTURED_PAGES, CAPTURE_WIDTHS, CAPTURE_SCHEMES]).map(
    ([locale, page, width, scheme]) => ({ locale, route: routeOf(locale, page), width, scheme }),
  );
}

/** The image file of a capture: `fr-docs-studio-guide-390-dark.png` (the home is `home`). */
export function captureName({ route, width, scheme }) {
  const [locale, ...page] = route.slice(1).split("/");
  return `${[locale, ...(page.length ? page : ["home"])].join("-")}-${width}-${scheme}.png`;
}

/** The address the export answers on: it is built with a trailing slash. */
export const urlPathOf = (route) => `${route}/`;
