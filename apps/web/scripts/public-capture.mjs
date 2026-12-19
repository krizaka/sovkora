import { PUBLIC_DOCS, PUBLIC_LOCALES } from "./public-routes.mjs";

/** The widths (phone, desktop) and colour schemes every page is captured in (krizaka-internal#4625). */
export const CAPTURE_WIDTHS = [390, 1440];
export const CAPTURE_SCHEMES = ["light", "dark"];

/** The pages captured under `/<locale>`: the home, the docs index, one docs page and the privacy page. */
const CAPTURED_PAGES = ["", "docs", `docs/${PUBLIC_DOCS[0]}`, "privacy"];

/** Every capture: one per page, language, width and scheme, in a stable order. */
export function captureList() {
  return PUBLIC_LOCALES.flatMap((locale) =>
    CAPTURED_PAGES.flatMap((page) =>
      CAPTURE_WIDTHS.flatMap((width) =>
        CAPTURE_SCHEMES.map((scheme) => ({
          locale,
          route: page ? `/${locale}/${page}` : `/${locale}`,
          width,
          scheme,
        })),
      ),
    ),
  );
}

/** The image file of a capture: `fr-docs-studio-guide-390-dark.png` (the home is `home`). */
export function captureName({ route, width, scheme }) {
  const [locale, ...page] = route.slice(1).split("/");
  return `${[locale, ...(page.length ? page : ["home"])].join("-")}-${width}-${scheme}.png`;
}

/** The address the export answers on: it is built with a trailing slash. */
export const urlPathOf = (route) => `${route}/`;
