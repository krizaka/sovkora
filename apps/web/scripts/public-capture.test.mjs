import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { PUBLIC_DOCS, PUBLIC_LOCALES } from "./public-routes.mjs";
import { CAPTURE_SCHEMES, CAPTURE_WIDTHS, captureList, captureName, urlPathOf } from "./public-capture.mjs";

/** The captures of the public export (krizaka-internal#4625): the pages a reviewer reads, in both languages, widths and themes. */
describe("captureList", () => {
  const list = captureList();

  it("holds the home, the packs, the docs index, one docs page and the privacy page of each language", () => {
    for (const locale of PUBLIC_LOCALES) {
      const routes = [...new Set(list.filter((c) => c.locale === locale).map((c) => c.route))];
      assert.deepEqual(routes, [
        `/${locale}`,
        `/${locale}/catalogue`,
        `/${locale}/docs`,
        `/${locale}/docs/${PUBLIC_DOCS[0]}`,
        `/${locale}/privacy`,
      ]);
    }
  });

  it("covers each page at 390 and 1440 wide, in light and in dark", () => {
    assert.deepEqual(CAPTURE_WIDTHS, [390, 1440]);
    assert.deepEqual(CAPTURE_SCHEMES, ["light", "dark"]);
    assert.equal(list.length, 2 * 5 * 2 * 2);
    for (const c of list.filter((x) => x.route === "/fr")) {
      assert.ok(CAPTURE_WIDTHS.includes(c.width) && CAPTURE_SCHEMES.includes(c.scheme));
    }
    const home = list.filter((c) => c.route === "/en").map((c) => `${c.width}-${c.scheme}`);
    assert.deepEqual(home.sort(), ["1440-dark", "1440-light", "390-dark", "390-light"]);
  });

  it("gives every capture its own image name", () => {
    const names = list.map(captureName);
    assert.equal(new Set(names).size, names.length);
    assert.ok(names.includes("en-docs-studio-guide-390-dark.png"));
    assert.ok(names.includes("fr-home-1440-light.png"));
  });
});

describe("urlPathOf", () => {
  it("ends a route with a slash: the export is built with trailingSlash", () => {
    assert.equal(urlPathOf("/fr"), "/fr/");
    assert.equal(urlPathOf("/fr/docs"), "/fr/docs/");
  });
});
