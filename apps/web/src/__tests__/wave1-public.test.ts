/** @jest-environment node */
import { NextRequest } from "next/server";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { siteMetadata } from "@/app/_seo/site-metadata";
import { contactUrl } from "@/core/config/contact";
import { developmentDeployment, indexable, isCodeNameAddress, NOINDEX_HEADER } from "@/core/config/indexing";
import { translations } from "@/core/context/translations";
import { localeHref, splitLocalePrefix } from "@/core/i18n/locale-negotiation";
import { proxy } from "@/proxy";

/** Wave 1 of the public-pages meeting (2026-11-05, krizaka-internal#2630): dev.sovkora.com says one line and breaks no link. */

const strings = (value: unknown): string[] => {
  if (typeof value === "string") {
    return [value];
  }
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(strings);
  }
  return [];
};

describe("French elision: a brand is never glued to an apostrophe", () => {
  it("no message writes qu'{brand}, d'{brand} or l'{brand} (Sovkora starts with a consonant, a brand may not)", () => {
    const hits = strings(translations.fr).filter((s) => /\b(qu|d|l|n|s|j|m|t|c)'\{brand\}/i.test(s));
    expect(hits).toEqual([]);
  });
});

describe("the hero promises a result, and names no host", () => {
  it("says what a Studio does, never that data stays (krizaka-internal#4635)", () => {
    for (const locale of ["en", "fr"] as const) {
      const said = JSON.stringify(translations[locale].publicHome);
      expect(said).not.toMatch(/ne sortent pas|stays in|sans faire sortir|not your data out/i);
      expect(said).not.toMatch(/www\.|\.com/i);
    }
    // A hosted model sends the request to its provider, and the page says so.
    expect(translations.fr.publicHome.trace.note).toContain("votre demande part chez son fournisseur");
    expect(translations.en.publicHome.trace.note).toContain("your request goes to its provider");
  });
});

describe("the contact link follows the page's language and says where it comes from", () => {
  it("krizaka.com/{fr|en}/contact with the product and the site", () => {
    expect(contactUrl("fr")).toBe("https://www.krizaka.com/fr/contact?topic=sovkora&source=sovkora-app");
    expect(contactUrl("en")).toBe("https://www.krizaka.com/en/contact?topic=sovkora&source=sovkora-app");
    // No code name in a public address either (krizaka-internal#2630).
    expect(contactUrl("fr") + contactUrl("en")).not.toMatch(/orazaka/i);
  });
});

describe("the language switch has a real address, never #", () => {
  it("names the language in the path and keeps the page", () => {
    expect(localeHref("fr", "/pricing")).toBe("/fr/pricing");
    expect(localeHref("en", "/fr/pricing")).toBe("/en/pricing");
    expect(localeHref("en", "/")).toBe("/en");
    expect(localeHref("fr", "/en")).toBe("/fr");
    expect(splitLocalePrefix(localeHref("en", "/fr/docs/101"))).toEqual({ locale: "en", path: "/docs/101" });
  });
});

describe("the title and the Open Graph follow the page's language", () => {
  it("fr: title, description and og:locale in French", () => {
    const m = siteMetadata("fr", true);
    expect(m.title).toBe("Sovkora : choisissez un Studio, repartez avec un résultat");
    expect(String(m.description)).toMatch(/^Un Studio fait un travail précis/);
    expect(m.openGraph).toMatchObject({ locale: "fr_CA", alternateLocale: "en_US", title: m.title });
    expect(m.twitter).toMatchObject({ title: m.title });
  });

  it("en: unchanged language, same line", () => {
    const m = siteMetadata("en", true);
    expect(String(m.title)).toMatch(/^Sovkora/);
    expect(m.openGraph).toMatchObject({ locale: "en_US", alternateLocale: "fr_CA" });
  });

  it("the canonical is on the www host, on the dev deployment too (never dev.sovkora.com)", () => {
    for (const open of [true, false]) {
      const m = siteMetadata("fr", open);
      expect(String(m.metadataBase)).toBe("https://www.sovkora.com/");
      expect(m.alternates?.canonical).toBe("./");
    }
  });

  it("a closed site says noindex in the page", () => {
    expect(siteMetadata("fr", false).robots).toEqual({ index: false, follow: false, noarchive: true });
    expect(siteMetadata("fr", true).robots).toBeUndefined();
  });
});

describe("dev.sovkora.com is the dev deployment: noindex, meta, header and robots; no code name on screen", () => {
  const live = { APP_PUBLIC_URL: "https://dev.sovkora.com" };

  it("knows the code-name hosts", () => {
    for (const host of ["orazaka.com", "www.yomizaka.com", "www.akinaza.com"]) {
      expect(`${host} ${isCodeNameAddress(host)}`).toBe(`${host} true`);
    }
    for (const host of ["dev.sovkora.com", "www.sovkora.com", "www.krizaka.com", "", undefined, null]) {
      expect(`${host} ${isCodeNameAddress(host)}`).toBe(`${host} false`);
    }
  });

  it("is not indexable and is the development deployment (shows banner)", () => {
    expect(indexable(live)).toBe(false);
    expect(developmentDeployment(live)).toBe(true);
    expect(developmentDeployment({ APP_SEARCH_INDEXING: "off" })).toBe(true);
    expect(developmentDeployment({ APP_PUBLIC_URL: "https://dev.orazaka.com" })).toBe(true);
    expect(indexable({ APP_PUBLIC_URL: "https://www.sovkora.com" })).toBe(true);
  });

  it("robots.txt disallows everything, the sitemap is empty, every answer carries X-Robots-Tag", () => {
    const keep = process.env.APP_PUBLIC_URL;
    process.env.APP_PUBLIC_URL = live.APP_PUBLIC_URL;
    try {
      expect(robots().rules).toEqual([{ userAgent: "*", disallow: "/" }]);
      expect(robots().sitemap).toBeUndefined();
      expect(sitemap()).toEqual([]);
      for (const path of ["/", "/fr", "/fr/pricing", "/login", "/robots.txt"]) {
        const res = proxy(new NextRequest(`https://dev.sovkora.com${path}`, { headers: { host: "dev.sovkora.com" } }));
        expect(`${path} ${res.headers.get("x-robots-tag")}`).toBe(`${path} ${NOINDEX_HEADER}`);
      }
    } finally {
      if (keep === undefined) {
        delete process.env.APP_PUBLIC_URL;
      } else {
        process.env.APP_PUBLIC_URL = keep;
      }
    }
  });
});
