import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { PUBLIC_ORIGIN, PUBLIC_ROOT_LOCALE, rootPageFromHome, writeRootPages } from "./public-root.mjs";
import { PUBLIC_LOCALES } from "./public-routes.mjs";

const HOME =
  '<!DOCTYPE html><html lang="en"><head><title>Sovkora</title><link rel="canonical" href="https://www.sovkora.com/en"/></head><body>Hero</body></html>';
const NOT_FOUND = '<!DOCTYPE html><html lang="en"><head><title>404</title></head><body>Lost</body></html>';

/** `/` of www.sovkora.com is the export's own page (krizaka-internal#4704): App Platform routes by prefix, so the root is a file. */
describe("the root page of the export", () => {
  it("is the English home itself, its canonical on /en/, no redirect page", () => {
    const page = rootPageFromHome(HOME);
    assert.equal(page, HOME.replace('href="https://www.sovkora.com/en"/', 'href="https://www.sovkora.com/en/"'));
    assert.match(page, /<link rel="canonical" href="https:\/\/www\.sovkora\.com\/en\/">/);
    assert.match(page, /lang="en"/);
    assert.doesNotMatch(page, /http-equiv/);
  });

  it("adds the canonical link when the home has none", () => {
    assert.ok(
      rootPageFromHome(HOME.replace(/<link[^>]*>/, "")).includes(
        '<link rel="canonical" href="https://www.sovkora.com/en/"></head>',
      ),
    );
  });

  it("names the public origin and an exported language", () => {
    assert.equal(PUBLIC_ORIGIN, "https://www.sovkora.com");
    assert.ok(PUBLIC_LOCALES.includes(PUBLIC_ROOT_LOCALE));
  });

  it("is written into a built export with its 404 page, next to the languages", () => {
    const out = mkdtempSync(join(tmpdir(), "public-root-"));
    for (const locale of PUBLIC_LOCALES) {
      mkdirSync(join(out, locale), { recursive: true });
    }
    writeFileSync(join(out, PUBLIC_ROOT_LOCALE, "index.html"), HOME);
    writeFileSync(join(out, PUBLIC_ROOT_LOCALE, "404.html"), NOT_FOUND);
    writeRootPages(out);
    assert.equal(readFileSync(join(out, "index.html"), "utf8"), rootPageFromHome(HOME));
    assert.equal(readFileSync(join(out, "404.html"), "utf8"), NOT_FOUND);
  });

  it("fails loudly when the export holds no English home", () => {
    const out = mkdtempSync(join(tmpdir(), "public-root-"));
    assert.throws(() => writeRootPages(out));
  });
});
