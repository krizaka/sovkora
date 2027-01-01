import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import { AI_CRAWLERS, auditLlms, auditRobots } from "./check-seo-family.mjs";
import { PUBLIC_ROUTES } from "./public-routes.mjs";
import { llmsTxt, pageFile, robotsTxt, sitemapUrls, sitemapXml, writeSeoFiles } from "./public-seo.mjs";

const HOST = "https://www.sovkora.com";
const PUBLISHER = { "@type": "Organization", name: "Krizaka", url: "https://www.krizaka.com" };
const LD = JSON.stringify({ "@graph": [{ "@type": "WebSite", name: "Sovkora", publisher: PUBLISHER }] });
const page = (route, ld = LD) =>
  `<html><head><title>Page ${route} &amp; more</title><meta name="description" content="One job &#x27;each&#x27;."/><script type="application/ld+json">${ld}</script></head></html>`;

/** robots.txt, sitemap.xml and llms.txt of the public site (krizaka-internal#7443). */
describe("the files a search engine reads first", () => {
  let dir;
  const put = (route, html) => {
    mkdirSync(dirname(pageFile(dir, route)), { recursive: true });
    writeFileSync(pageFile(dir, route), html);
  };
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "public-seo-"));
    for (const route of PUBLIC_ROUTES) {
      put(route, page(route));
    }
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("robots.txt welcomes every crawler of the family, names no app path and points at the www sitemap", () => {
    const groups = robotsTxt().trim().split("\n\n");
    assert.deepEqual(groups, [
      ...["*", ...AI_CRAWLERS].map((agent) => `User-agent: ${agent}\nAllow: /`),
      `Sitemap: ${HOST}/sitemap.xml`,
    ]);
  });

  it("sitemap.xml lists exactly the exported routes of both languages on www", () => {
    const xml = sitemapXml();
    assert.deepEqual(
      sitemapUrls(xml),
      PUBLIC_ROUTES.map((route) => `${HOST}${route}/`),
    );
    assert.ok(!sitemapUrls(xml).includes(`${HOST}/`));
    assert.ok(!xml.includes("<lastmod>"));
  });

  it("llms.txt is written from the exported pages, on www, with the publisher linked", () => {
    const text = llmsTxt(dir);
    assert.ok(text.startsWith("# Sovkora\n\n> One job 'each'.\n"));
    for (const route of PUBLIC_ROUTES) {
      assert.ok(text.includes(`- [Page ${route} & more](${HOST}${route}/)\n`), route);
    }
    assert.ok(text.includes("- [Krizaka](https://www.krizaka.com)"));
    assert.equal(text.split(HOST).length - 1, PUBLIC_ROUTES.length);
    for (const word of ["dev.", "/api/", "/pricing"]) {
      assert.ok(!text.includes(word), word);
    }
  });

  it("stops the build on a home with no publisher, or a page with no title", () => {
    put("/en", page("/en", "{}"));
    assert.throws(() => llmsTxt(dir), /names no publisher/);
    put("/en", page("/en"));
    put("/fr/docs", "<html></html>");
    assert.throws(() => llmsTxt(dir), /no title on \/fr\/docs/);
  });

  it("writes the three crawl files at the root of a built export, clean for the family auditors", () => {
    writeSeoFiles(dir);
    const read = (name) => readFileSync(join(dir, name), "utf8");
    assert.ok(existsSync(join(dir, "sitemap.xml")));
    assert.deepEqual(auditRobots(read("robots.txt"), { host: HOST }), []);
    assert.deepEqual(auditLlms(read("llms.txt"), { host: HOST }), []);
  });
});
