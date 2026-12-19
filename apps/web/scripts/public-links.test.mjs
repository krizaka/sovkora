import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import { checkInternalLinks, internalTarget } from "./public-links.mjs";

describe("internalTarget", () => {
  it("keeps the path of an internal address, without query or fragment", () => {
    assert.equal(internalTarget("/fr/docs/?a=1#top"), "/fr/docs/");
  });
  it("ignores outside, protocol, fragment-only and relative addresses", () => {
    for (const href of ["https://sovkora.com/x", "//cdn.example/x", "mailto:a@b.c", "#top", "docs", ""]) {
      assert.equal(internalTarget(href), null, href);
    }
  });
});

describe("checkInternalLinks", () => {
  let dir;
  const put = (file, text = "") => {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  };
  const page = (...hrefs) => hrefs.map((h) => `<a href="${h}">x</a>`).join("");
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "public-links-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("passes when every internal link lands on a page or a file of the export", () => {
    put("fr/index.html", page("/fr/docs/", "/fr/docs", "/favicon.svg", "https://x.test/", "/fr/docs/#a"));
    put("fr/docs/index.html", page("/fr/"));
    put("favicon.svg", "<svg/>");
    assert.deepEqual(checkInternalLinks(dir), []);
  });

  it("names the page and the link when the export does not hold the target", () => {
    put("fr/index.html", page("/fr/docs/", "/fr/pricing/"));
    put("fr/docs/index.html", page("/fr/gone"));
    assert.deepEqual(checkInternalLinks(dir), [
      "dead internal link on /fr/docs: /fr/gone",
      "dead internal link on /fr: /fr/pricing/",
    ]);
  });

  it("reads a src as a link too: a broken image is a dead internal address", () => {
    put("fr/index.html", `<img src="/fr/missing.png">`);
    assert.deepEqual(checkInternalLinks(dir), ["dead internal link on /fr: /fr/missing.png"]);
  });
});
