/** @jest-environment node */
import { publicSiteMetadata, siteMetadata } from "@/app/_seo/site-metadata";

/** The public export's metadata (krizaka-internal#7443): one build per language, each with its own addresses. */
describe("the metadata of the public site", () => {
  it("the public build's canonical and share image carry the language", () => {
    for (const locale of ["fr", "en"] as const) {
      const m = publicSiteMetadata(locale);
      expect(m.metadataBase?.toString()).toBe(`https://www.sovkora.com/${locale}/`);
      expect(m.alternates?.canonical).toBe("./");
      const image = expect.objectContaining({ url: `https://www.sovkora.com/${locale}/og.png` });
      expect(m.openGraph?.images).toEqual([image]);
      expect(m.twitter?.images).toEqual([image]);
      expect(m.title).toBe(siteMetadata(locale, true).title);
      expect(m.robots).toBeUndefined();
    }
    expect(siteMetadata("fr", true).metadataBase?.toString()).toBe("https://www.sovkora.com/");
  });
});
