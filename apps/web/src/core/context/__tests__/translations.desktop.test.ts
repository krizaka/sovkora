import { desktop } from "@/core/context/translations.desktop";

describe("translations.desktop", () => {
  it("the desktop page has no services, troubleshooting or requirements section", () => {
    for (const locale of ["en", "fr"] as const) {
      const words = desktop[locale] as unknown as Record<string, unknown>;
      expect(words).not.toHaveProperty("services");
      expect(words).not.toHaveProperty("trouble");
      expect(words).not.toHaveProperty("requirements");
      expect(JSON.stringify(words)).not.toMatch(
        /PostgreSQL|RabbitMQ|Redis|Ollama|Docker|brew install|sovkora doctor|self-hosting/i,
      );
    }
  });
});
