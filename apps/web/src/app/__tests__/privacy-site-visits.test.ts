import { PRIVACY_CONTENT } from "@/features/landing/utils/legal-content";

/** The public site counts its arrivals (`src/core/visits/arrival.ts`): the policy says so, who receives them and what is not kept. */
describe("the privacy policy says the visits are counted", () => {
  it.each(["fr", "en"] as const)("says what is counted, what is not kept and who receives it (%s)", (locale) => {
    const text = PRIVACY_CONTENT[locale].sections.at(-1)?.text;
    expect(text).toEqual(expect.stringMatching(/www\.sovkora\.com.*cookie.*IP.*Cloudflare.*Grafana Cloud/));
  });
});
