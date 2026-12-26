import { test, expect } from "@playwright/test";
import { signInAsDemoUser } from "./support/mock-session";

/**
 * The API keys screen, end to end on a phone and on a desk, in both languages and both themes (krizaka-internal#8310): a key is
 * created, its secret is shown once, a revocation the API fails leaves the key with a message (krizaka-internal#8332), then the key
 * is revoked. Mocked (no backend), as the other suites.
 */
const WORDS = {
  en: {
    name: "Name",
    create: "Create API key",
    secret: "Your new key",
    done: "Done",
    revoke: "Revoke Laptop",
    refused: "it still works",
  },
  fr: {
    name: "Nom",
    create: "Créer une clé API",
    secret: "Votre nouvelle clé",
    done: "Terminé",
    revoke: "Révoquer Laptop",
    refused: "elle fonctionne encore",
  },
} as const;

for (const locale of ["en", "fr"] as const) {
  for (const theme of ["light", "dark"] as const) {
    for (const width of [390, 1280]) {
      test(`a key is created, shown once, kept when the API fails, then revoked (${locale}, ${theme}, ${width}px)`, async ({
        page,
      }) => {
        const words = WORDS[locale];
        let keys: unknown[] = [];
        let revokeFails = true;
        await signInAsDemoUser(page);
        await page.route("**/api/v1/**", async (route) => {
          const url = route.request().url();
          const method = route.request().method();
          let body: unknown = [];
          let status = 200;
          if (url.includes("/api-keys")) {
            const key = {
              id: "k1",
              name: "Laptop",
              keyPrefix: "oz_abcd",
              createdAt: "2026-11-05T12:00:00Z",
              lastUsedAt: null,
            };
            if (method === "POST") {
              keys = [key];
              body = { ...key, key: "oz_shown-once" };
            } else if (method === "DELETE" && revokeFails) {
              revokeFails = false;
              status = 500;
            } else {
              keys = method === "DELETE" ? [] : keys;
              body = keys;
            }
          } else if (url.includes("/jobs")) {
            body = { content: [], totalPages: 0, totalElements: 0 };
          } else if (url.includes("/profile")) {
            body = { preferences: { language: locale, theme } };
          }
          await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
        });
        await page.addInitScript(
          ([language, look]) => {
            localStorage.setItem("orazaka_language", language);
            localStorage.setItem("kz-theme", look);
          },
          [locale, theme],
        );
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto("/settings/api-keys");

        await page.getByLabel(words.name, { exact: true }).fill("Laptop");
        await page.getByRole("button", { name: words.create }).click();
        await expect(page.getByLabel(words.secret)).toHaveValue("oz_shown-once");
        await expect(page.getByRole("button", { name: words.revoke })).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        if (process.env.OUT) {
          await page.screenshot({ path: `${process.env.OUT}/api-keys-${locale}-${theme}-${width}.png` });
        }
        await page.getByRole("button", { name: words.done }).click();
        await expect(page.getByLabel(words.secret)).toHaveCount(0);
        await page.getByRole("button", { name: words.revoke }).click();
        await expect(page.getByText(words.refused)).toBeVisible();
        await expect(page.getByRole("button", { name: words.revoke })).toBeVisible();
        if (process.env.OUT) {
          await page.screenshot({ path: `${process.env.OUT}/api-keys-refused-${locale}-${theme}-${width}.png` });
        }
        await page.getByRole("button", { name: words.revoke }).click();
        await expect(page.getByRole("button", { name: words.revoke })).toHaveCount(0);
        await expect(page.getByText(words.refused)).toHaveCount(0);
      });
    }
  }
}
