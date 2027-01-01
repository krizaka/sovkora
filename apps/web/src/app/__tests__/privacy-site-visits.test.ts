import { PRIVACY_CONTENT } from "@/features/landing/utils/legal-content";

/** The public site counts its arrivals (`public-build/ArrivalSignal.tsx`): the policy says what is counted, what the browser keeps, who receives it and how to refuse. */
describe("the privacy policy says the visits are counted", () => {
  it.each([
    [
      "fr",
      /www\.sovkora\.com.*pays.*appareil.*date de votre dernière visite.*IP.*Cloudflare.*Grafana Cloud.*\/fr\/\?visits=off/,
    ],
    [
      "en",
      /www\.sovkora\.com.*country.*device.*date of your last visit.*IP.*Cloudflare.*Grafana Cloud.*\/en\/\?visits=off/,
    ],
  ] as const)(
    "says what is counted, what the browser keeps, who receives it and how to refuse (%s)",
    (locale, expected) => {
      expect(PRIVACY_CONTENT[locale].sections.find(({ title }) => title.startsWith("6."))?.text).toMatch(expected);
    },
  );

  it.each(["fr", "en"] as const)("names the security cookie of Cloudflare (%s)", (locale) => {
    expect(PRIVACY_CONTENT[locale].sections.at(-1)?.text).toMatch(/__cf_bm.*Cloudflare.*30 minutes/);
  });
});
