import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PRIVACY_CONTENT } from "@/features/landing/utils/legal-content";

const studioSettings = readFileSync(
  resolve(
    __dirname,
    "../../../../../services/studio/sovkora-studio-service/src/main/resources/db/migration/V1__studio_baseline.sql",
  ),
  "utf8",
);
const deployment = readFileSync(resolve(__dirname, "../../../../../infra/deploy/sovkora-dev.app.yaml"), "utf8");
/** The value of a setting of the online Sovkora, as its deployment file writes it. */
const settingOf = (key: string) => new RegExp(String.raw`key: ${key},[^}]*value: "?([^"}\s]+)`).exec(deployment)?.[1];
const sectionOf = (locale: "fr" | "en", number: number) => PRIVACY_CONTENT[locale].sections[number - 1];

/** The policy keeps apart the online account, whose data is on our servers, and Sovkora on one's own machine. */
describe("the privacy policy of an online account", () => {
  it("the policy names both cases", () => {
    expect(sectionOf("fr", 1).title).toBe("1. Sovkora en ligne");
    expect(sectionOf("fr", 2).title).toBe("2. Sovkora installé chez vous");
    expect(sectionOf("en", 1).title).toBe("1. Sovkora online");
    expect(sectionOf("en", 2).title).toBe("2. Sovkora on your own machine");
  });

  it("the online part matches the deployment", () => {
    expect(deployment).toMatch(/^region: tor$/m);
    expect(settingOf("MEDIA_STORAGE_PROVIDER")).toBe("bunny");
    expect(settingOf("MEDIA_STORAGE_ENDPOINT")).toBe("ny.storage.bunnycdn.com");
    expect(settingOf("ORAZAKA_CORE_DEFAULT_PROVIDER")).toBe("do-inference");
    const studioDays = /'retention\.run-days', '(\d+)'/.exec(studioSettings)?.[1];
    const days = settingOf("MEDIA_RETENTION_DAYS");
    expect(sectionOf("fr", 1).text).toMatch(
      new RegExp(`DigitalOcean, à Toronto.*Bunny.*aux États-Unis.*après ${days} jours.*Studio.*${studioDays} jours`),
    );
    expect(sectionOf("en", 1).text).toMatch(
      new RegExp(
        `DigitalOcean, in Toronto.*Bunny.*in the United States.*after ${days} days.*Studio.*${studioDays} days`,
      ),
    );
    expect(sectionOf("fr", 3).text).toMatch(/hors du Canada.*DigitalOcean.*RunPod/);
    expect(sectionOf("en", 3).text).toMatch(/outside Canada.*DigitalOcean.*RunPod/);
  });

  it("the date follows the text", () => {
    expect(PRIVACY_CONTENT.fr.lastUpdated).toContain("1er janvier 2027");
    expect(PRIVACY_CONTENT.en.lastUpdated).toContain("January 1, 2027");
  });
});
