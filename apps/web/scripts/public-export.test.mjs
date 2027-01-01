import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  PUBLIC_DOCS,
  PUBLIC_LOCALES,
  PUBLIC_PAGES,
  PUBLIC_ROUTES,
  STAGED_FILES,
  publicDocsIndex,
  publicDocsSources,
  secondVersions,
} from "./public-routes.mjs";
import {
  GUARD_BIN,
  HOME_SECTIONS,
  checkAmounts,
  checkCreditAmounts,
  checkHome,
  checkMediaPaths,
  checkPricingLinks,
  checkRetiredClaims,
  checkRoutes,
  checkSeoFamily,
  exportDirOf,
  guardArgs,
  routeOf,
} from "./check-public-export.mjs";
import { publicUrl, writeSeoFiles } from "./public-seo.mjs";

const org = await import("@krizaka/org");
const APP = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The public export of Sovkora (krizaka-internal#4625): a clean export passes; each way out of the list fails. */
describe("the exported routes", () => {
  it("are the home, the packs, the docs and the privacy page, in French and in English", () => {
    assert.deepEqual(PUBLIC_LOCALES, ["fr", "en"]);
    assert.deepEqual(PUBLIC_PAGES.slice(0, 4), ["", "catalogue", "catalogue/media", "docs"]);
    assert.deepEqual(PUBLIC_PAGES.slice(-1), ["privacy"]);
    for (const route of ["/fr", "/en", "/fr/catalogue", "/en/catalogue", "/fr/docs", "/en/docs", "/en/privacy"]) {
      assert.ok(PUBLIC_ROUTES.includes(route), route);
    }
  });

  it("hold no pricing page and stage none: no price is shown until sign-ups open (krizaka-internal#7321)", () => {
    assert.ok(!PUBLIC_PAGES.includes("pricing"));
    assert.ok(!PUBLIC_ROUTES.some((r) => r.split("/").includes("pricing")));
    assert.ok(!STAGED_FILES.some(({ at }) => at.split(/[\\/]/).includes("pricing")));
  });

  it("leave out every page that needs an account, a server or a download", () => {
    for (const page of ["login", "register", "download", "desktop", "terms", "api", "settings"]) {
      assert.ok(!PUBLIC_ROUTES.some((r) => r.split("/").includes(page)), page);
    }
  });

  it("leave the dev app's own pricing route as it is", () => {
    assert.ok(readFileSync(join(APP, "src/app/pricing/page.tsx"), "utf8").includes("PricingEditions"));
    assert.ok(readFileSync(join(APP, "src/core/config/app-routes.ts"), "utf8").includes('"/pricing"'));
  });

  it("publish docs pages that exist in the docs index", () => {
    const slugs = JSON.parse(readFileSync(join(APP, "content/docs/index.json"), "utf8")).map((e) => e.slug);
    for (const slug of PUBLIC_DOCS) {
      assert.ok(slugs.includes(slug), slug);
    }
  });

  it("are the dev app's own page files: the home and the packs are one file each for dev and production (krizaka-internal#3339)", () => {
    const from = Object.fromEntries(STAGED_FILES.map((file) => [file.at, file.from]));
    assert.equal(from["page.tsx"], join("src", "app", "page.tsx"));
    assert.equal(from[join("catalogue", "page.tsx")], join("src", "app", "catalogue", "page.tsx"));
    assert.deepEqual(secondVersions(), []);
  });

  it("name a second version of a public page, when one is staged (krizaka-internal#3339)", () => {
    const twin = { at: "page.tsx", from: join("public-build", "home-page.tsx") };
    const staged = [...STAGED_FILES.filter(({ at }) => at !== "page.tsx"), twin];
    assert.deepEqual(secondVersions(staged), [
      `${join("public-build", "home-page.tsx")} is a second version of ${join("src", "app", "page.tsx")}`,
    ]);
  });

  it("stage only page files that exist", () => {
    for (const { from } of STAGED_FILES) {
      assert.doesNotThrow(() => readFileSync(join(APP, from)), from);
    }
  });
});

describe("the published docs", () => {
  const index = [{ slug: "101" }, { slug: "security" }, { slug: "api" }, { slug: "studio-guide" }];
  it("keep, in order, the entries of the list", () => {
    assert.deepEqual(
      publicDocsIndex(index).map((e) => e.slug),
      ["security", "studio-guide"],
    );
  });
  it("keep the sources of the published pages only: a link to another page is no link", () => {
    assert.deepEqual(publicDocsSources({ "docs/101.md": "101", "SECURITY.md": "security" }), {
      "SECURITY.md": "security",
    });
  });
});

describe("routeOf", () => {
  it("reads an index.html as its folder", () => {
    assert.equal(routeOf("/o", "/o/fr/docs/index.html"), "/fr/docs");
    assert.equal(routeOf("/o", "/o/fr/index.html"), "/fr");
    assert.equal(routeOf("/o", "/o/fr/docs.html"), "/fr/docs");
  });
});

describe("checkRoutes", () => {
  let dir;
  const put = (route, text = "<html></html>") => {
    mkdirSync(join(dir, route), { recursive: true });
    writeFileSync(join(dir, route, "index.html"), text);
  };
  const cleanExport = () => {
    for (const route of PUBLIC_ROUTES) {
      put(route.slice(1));
    }
    // the static host's 404 page of each language is not a route
    for (const locale of PUBLIC_LOCALES) {
      put(`${locale}/404`);
    }
  };
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "public-export-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("passes on exactly the public routes", () => {
    cleanExport();
    assert.deepEqual(checkRoutes(dir), []);
  });

  it("accepts the root files of the export: `/` is its own page and 404.html its 404 page (krizaka-internal#4704)", () => {
    cleanExport();
    writeFileSync(join(dir, "index.html"), "<html></html>");
    writeFileSync(join(dir, "404.html"), "<html></html>");
    assert.deepEqual(checkRoutes(dir), []);
  });

  for (const route of ["fr/login", "en/desktop", "fr/terms", "fr/docs/api", "fr/rapport/abc"]) {
    it(`fails on the route /${route}`, () => {
      cleanExport();
      put(route);
      assert.ok(checkRoutes(dir).includes(`route outside the public list: /${route}`));
    });
  }

  it("fails on a pricing page in the export", () => {
    cleanExport();
    put("fr/pricing");
    assert.ok(checkRoutes(dir).includes("route outside the public list: /fr/pricing"));
  });

  it("fails on a missing public route", () => {
    cleanExport();
    rmSync(join(dir, "en/privacy"), { recursive: true });
    assert.ok(checkRoutes(dir).includes("missing public route: /en/privacy"));
  });

  it("fails on a link to a pricing route and names the page", () => {
    cleanExport();
    put("fr/docs", '<html><a href="/fr/pricing/">Tarifs</a></html>');
    put("en", '<html><a href="/en/pricing#plans">Pricing</a></html>');
    assert.deepEqual(checkPricingLinks(dir), [
      "link to a pricing route on /en: /en/pricing#plans",
      "link to a pricing route on /fr/docs: /fr/pricing/",
    ]);
  });

  it("passes the links of a clean export, and a path that only contains the word", () => {
    cleanExport();
    put("fr/docs", '<html><a href="/fr/docs/studio-guide/">Guide</a><a href="/fr/repricing-notes">x</a></html>');
    assert.deepEqual(checkPricingLinks(dir), []);
  });

  it("fails on an amount such as « 9,99 $ » and names the page", () => {
    cleanExport();
    put("fr", "<html><p>Dès 9,99 $ par mois</p></html>");
    put("en", "<html><p>From $9.99 a month</p></html>");
    assert.deepEqual(checkAmounts(dir), ["amount on /en: $9.99", "amount on /fr: 9,99 $"]);
  });

  it("does not read a script's data or a plain number as an amount", () => {
    cleanExport();
    put("fr", '<html><script>self.__next_f.push(["$L1","1,00 $"])</script><p>Version 1.2.3, 12 pages</p></html>');
    assert.deepEqual(checkAmounts(dir), []);
  });

  describe("the retired claims (krizaka-internal#7446)", () => {
    it("fails on a page or a meta tag that says data never leaves, in French or English, and names the claim", () => {
      cleanExport();
      put(
        "fr",
        '<html><head><meta name="description" content="Vos modèles : vos données ne sortent pas."></head></html>',
      );
      put("en", "<html><p>One Mac (Metal) — nothing left the machine</p></html>");
      assert.deepEqual(checkRetiredClaims(dir), [
        "retired claim on /en (never-leaves): left the machine",
        "retired claim on /fr (never-leaves): ne sortent pas",
      ]);
    });

    it("fails on an agent that waits for its plan to be approved, with an encoded apostrophe", () => {
      cleanExport();
      put("fr", "<html><li>Un agent n&#x27;agit qu&#x27;une fois son plan approuvé.</li></html>");
      put("en", "<html><li>An agent acts only once you approve its plan.</li></html>");
      assert.deepEqual(checkRetiredClaims(dir), [
        "retired claim on /en (plan-approval): approve its plan",
        "retired claim on /en (plan-approval): once you approve",
        "retired claim on /fr (plan-approval): plan approuvé",
      ]);
    });

    it("passes the promise that is true: you choose where it runs", () => {
      cleanExport();
      put("fr", "<html><p>Un modèle hébergé ne sert que si vous le branchez.</p></html>");
      assert.deepEqual(checkRetiredClaims(dir), []);
    });
  });

  describe("the credit amounts (krizaka-internal#7446)", () => {
    it("fails on a credit amount, in French or English, and names the page", () => {
      cleanExport();
      put("fr", "<html><span>200 crédits par exécution</span></html>");
      put("en", "<html><span>1,200</span> <span>credits per run</span></html>");
      assert.deepEqual(checkCreditAmounts(dir), [
        "credit amount on /en: 1,200 credits",
        "credit amount on /fr: 200 crédits",
      ]);
    });

    it("passes the word alone: no amount, no claim", () => {
      cleanExport();
      put("en", "<html><p>Credits are not sold. 12 pages.</p></html>");
      assert.deepEqual(checkCreditAmounts(dir), []);
    });
  });

  describe("the public home (krizaka-internal#3339)", () => {
    const sections = HOME_SECTIONS.map((id) => `<section id="${id}"></section>`).join("");
    const homes = (text) => PUBLIC_LOCALES.forEach((locale) => put(locale, `<html>${sections}${text}</html>`));

    it("passes with every section in the HTML, the layout's noscript rule and its payload included", () => {
      homes(
        "<noscript><style>[data-reveal]{opacity:1}</style></noscript><script>f('[data-reveal]{opacity:1}')</script><p>Hello</p>",
      );
      assert.deepEqual(checkHome(dir), []);
    });

    it("names a section that is not in the HTML before the scripts run", () => {
      homes("");
      put("fr", `<html>${sections.replace('id="limits"', "")}</html>`);
      assert.deepEqual(checkHome(dir), ["/fr missing section: limits"]);
    });

    it("refuses a home whose HTML hides a block, and accepts one that will arrive", () => {
      homes('<section data-reveal="section"><h2>Hello</h2></section>');
      assert.deepEqual(checkHome(dir), []);
      homes('<section data-reveal="section" data-unseen=""><h2>Hello</h2></section>');
      assert.deepEqual(
        checkHome(dir),
        PUBLIC_LOCALES.map((locale) => `/${locale} not allowed: data-unseen`),
      );
    });

    it("fails on a block that waits for a script, a link to the code, an e-mail address and the retired name", () => {
      homes("");
      const name = "Ora" + "zaka";
      put(
        "en",
        `<html>${sections}<div data-unseen="" style="opacity:0"></div><a href="https://github.com/x">x</a><a href="mailto:x">x</a>${name}</html>`,
      );
      assert.deepEqual(checkHome(dir), [
        "/en not allowed: github.com",
        "/en not allowed: mailto:",
        `/en not allowed: ${name.toLowerCase()}`,
        "/en not allowed: data-unseen",
        "/en not allowed: opacity:0",
      ]);
    });
  });

  describe("the media paths (krizaka-internal#7455)", () => {
    const OLD = ["sites", "ora" + "zaka"].join("/");

    it("fails on a src, srcset or poster that names the old path, and names the page", () => {
      cleanExport();
      put(
        "fr",
        `<html><img src="https://cdn.example/${OLD}/home/a.webp"/><video poster="/${OLD}/b.webp"></video></html>`,
      );
      put("en", `<html><img srcset="https://cdn.example/${OLD}/c.webp 2x"/></html>`);
      assert.deepEqual(checkMediaPaths(dir), [
        `old media path on /en: https://cdn.example/${OLD}/c.webp`,
        `old media path on /fr: /${OLD}/b.webp`,
        `old media path on /fr: https://cdn.example/${OLD}/home/a.webp`,
      ]);
    });

    it("finds the old path anywhere in the export: quotes, imagesrcset, the inline payload, a style and a payload file", () => {
      cleanExport();
      put(
        "fr",
        `<html><img src='https://cdn.example/${OLD}/a.webp'/><link imagesrcset="https://cdn.example/${OLD}/b.webp 2x"/>` +
          `<script>self.__next_f.push([1,"{\\"src\\":\\"https://cdn.example/${OLD}/c.webp\\"}"])</script></html>`,
      );
      mkdirSync(join(dir, "_next/static/css"), { recursive: true });
      writeFileSync(join(dir, "_next/static/css/app.css"), `.hero{background:url(https://cdn.example/${OLD}/d.webp)}`);
      writeFileSync(
        join(dir, "en.txt"),
        `1:["$","video",null,{"poster":"https://cdn.example/${OLD.toUpperCase()}/e.webp"}]`,
      );
      assert.deepEqual(checkMediaPaths(dir), [
        `old media path on /fr: https://cdn.example/${OLD}/a.webp`,
        `old media path on /fr: https://cdn.example/${OLD}/b.webp`,
        `old media path on /fr: https://cdn.example/${OLD}/c.webp`,
        `old media path on _next/static/css/app.css: https://cdn.example/${OLD}/d.webp`,
        `old media path on en.txt: https://cdn.example/${OLD.toUpperCase()}/e.webp`,
      ]);
    });

    it("fails on a media attribute that names the old name outside the old folder", () => {
      cleanExport();
      const name = "ora" + "zaka";
      put("en", `<html><img src="https://cdn.example/products/${name}/a.webp"/></html>`);
      assert.deepEqual(checkMediaPaths(dir), [`old media path on /en: https://cdn.example/products/${name}/a.webp`]);
    });

    it("passes media under sites/sovkora", () => {
      cleanExport();
      put("en", '<html><img src="https://cdn.example/sites/sovkora/home/a.webp"/></html>');
      assert.deepEqual(checkMediaPaths(dir), []);
    });
  });
});

describe("exportDirOf", () => {
  it("defaults to out-public and refuses a folder outside the app", () => {
    assert.equal(exportDirOf(undefined, "/app"), "/app/out-public");
    assert.throws(() => exportDirOf("../elsewhere", "/app"), /outside the app/);
    assert.throws(() => exportDirOf("/etc", "/app"), /outside the app/);
  });
});

/** The shared guard (@krizaka/config export-guard, krizaka-internal#4623) judges what the pages carry: red on a sign-in link, green on a clean export. */
describe("the shared export guard", () => {
  let inside;
  const guard = (folder) =>
    spawnSync(process.execPath, [GUARD_BIN, ...guardArgs(relative(APP, folder), org)], { cwd: APP, encoding: "utf8" });
  beforeEach(() => {
    inside = mkdtempSync(join(APP, "guard-fixture-"));
    mkdirSync(join(inside, "fr"));
  });
  afterEach(() => rmSync(inside, { recursive: true, force: true }));

  it("refuses a folder that could read as an option or leave the app", () => {
    assert.throws(() => guardArgs("--help", org), /plain relative path/);
    assert.throws(() => guardArgs("a b; rm", org), /plain relative path/);
    assert.equal(guardArgs("out-public", org)[0], "./out-public");
  });

  it("is told Sovkora's status and no allowed amount", () => {
    const args = guardArgs("out-public", org);
    assert.equal(args[args.indexOf("--product") + 1], "sovkora");
    assert.equal(args[args.indexOf("--status") + 1], "development");
    assert.ok(!args.includes("--allow-amount"));
  });

  it("is red on an export with a sign-in link", () => {
    writeFileSync(join(inside, "fr/index.html"), '<html><a href="/fr/sign-in">Sign in</a></html>');
    const run = guard(inside);
    assert.equal(run.status, 1);
    assert.match(run.stdout + run.stderr, /sign-in/i);
  });

  it("is red on the product's old code name in a page's title, alt or meta (founder, 2026-12-20)", () => {
    const old = Object.keys(org.CODE_NAMES).find((name) => org.CODE_NAMES[name] === "sovkora");
    const page = `<html><head><title>${old}</title><meta property="og:title" content="${old}"></head><img alt="${old}"></html>`;
    writeFileSync(join(inside, "fr/index.html"), page);
    assert.equal(guard(inside).status, 1);
  });

  it("is red on a « soon » offer on the pricing page", () => {
    mkdirSync(join(inside, "fr/pricing"));
    writeFileSync(join(inside, "fr/pricing/index.html"), "<html><p>Business: Bientôt</p></html>");
    assert.equal(guard(inside).status, 1);
  });

  it("is red on an amount that is not an example", () => {
    writeFileSync(join(inside, "fr/index.html"), "<html><p>Run cost: $1.76</p></html>");
    assert.equal(guard(inside).status, 1);
  });

  it("is green on a clean export", () => {
    writeFileSync(join(inside, "fr/index.html"), "<html><p>Hello</p></html>");
    assert.equal(guard(inside).status, 0);
  });
});

/** The family's daily SEO check, on the built export (krizaka-internal#7443). */
describe("checkSeoFamily", () => {
  const WWW = "https://www.sovkora.com";
  const ORG = { "@id": "https://www.krizaka.com/#organization", name: "Krizaka", url: "https://www.krizaka.com" };
  const LD = JSON.stringify({ "@graph": [{ "@type": "WebSite", name: "Sovkora", publisher: ORG }] });
  const seoPage = (route, { canonical = publicUrl(route), image = `${WWW}/${route.split("/")[1]}/og.png` } = {}) =>
    [
      "<html><head><title>Sovkora</title>",
      '<meta name="description" content="A Studio does one job: an image, a video, a checked contract."/>',
      `<link rel="canonical" href="${canonical}"/>`,
      '<meta property="og:title" content="Sovkora"/><meta property="og:description" content="Sovkora"/>',
      image ? `<meta property="og:image" content="${image}"/>` : "",
      `<meta name="twitter:card" content="summary_large_image"/><script type="application/ld+json">${LD}</script>`,
      "</head></html>",
    ].join("");
  let dir;
  const put = (route, options) => {
    mkdirSync(join(dir, route), { recursive: true });
    writeFileSync(join(dir, route, "index.html"), seoPage(route, options));
  };
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "public-export-seo-"));
    PUBLIC_ROUTES.forEach((route) => put(route));
    PUBLIC_LOCALES.forEach((locale) => writeFileSync(join(dir, locale, "og.png"), "png"));
    writeSeoFiles(dir);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("checkSeoFamily names each crawl file missing at the root", () => {
    for (const name of ["robots.txt", "sitemap.xml", "llms.txt"]) {
      rmSync(join(dir, name));
    }
    assert.deepEqual(checkSeoFamily(dir), [
      "missing file at the root of the export: robots.txt",
      "missing file at the root of the export: sitemap.xml",
      "missing file at the root of the export: llms.txt",
    ]);
  });

  it("checkSeoFamily refuses a sitemap that misses a page or lists another one", () => {
    const sitemap = readFileSync(join(dir, "sitemap.xml"), "utf8");
    writeFileSync(join(dir, "sitemap.xml"), sitemap.replace(`${WWW}/fr/docs/<`, `${WWW}/docs/<`));
    assert.deepEqual(checkSeoFamily(dir), [
      `sitemap.xml: ${WWW}/fr/docs/ is not listed`,
      `sitemap.xml: ${WWW}/docs/ is not an exported page`,
    ]);
  });

  it("checkSeoFamily refuses a canonical that drops the language", () => {
    put("/fr/docs", { canonical: `${WWW}/docs/` });
    assert.deepEqual(checkSeoFamily(dir), [`/fr/docs: canonical ${WWW}/docs/ is not ${WWW}/fr/docs/`]);
  });

  it("checkSeoFamily refuses a page without a share image the export holds", () => {
    assert.deepEqual(checkSeoFamily(dir), []);
    put("/fr/docs", { image: "" });
    put("/en/docs", { image: `${WWW}/og.png` });
    put("/en/privacy", { image: "https://dev.sovkora.com/en/og.png" });
    assert.deepEqual(checkSeoFamily(dir), [
      "/fr/docs: og:image missing",
      `/en/docs: og:image is not a file of the export: ${WWW}/og.png`,
      "/en/privacy: og:image is not a file of the export: https://dev.sovkora.com/en/og.png",
    ]);
  });
});
