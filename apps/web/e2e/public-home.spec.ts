import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";

/**
 * The public home and the packs page in a browser (krizaka-internal#3339): the first screen does not move, every section is
 * visible with JavaScript off, a page is complete as stills under reduced motion, and axe finds nothing in either theme.
 */
const AXE = readFileSync(createRequire(__filename).resolve("axe-core/axe.min.js"), "utf8");
const SECTIONS = ["#studios", "#apps", "#at-work", "#limits", "#contact"];
const PAGES = ["/", "/catalogue"];
const PHONE = { width: 390, height: 844 };

/** The rules of WCAG 2 A and AA the page breaks, with the first element of each. */
const violations = async (page: Page) => {
  await page.evaluate(AXE);
  return page.evaluate(async () => {
    const { axe } = globalThis as unknown as { axe: typeof import("axe-core") };
    const found = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] });
    return found.violations.map((v) => `${v.id}: ${v.nodes[0].target.join(" ")}`);
  });
};

/** How many elements of a locator are whole inside the first screen. */
const wholeOnScreen = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll(
    (found) =>
      found.filter((element) => {
        const { top, bottom } = element.getBoundingClientRect();
        return top >= 0 && bottom <= innerHeight;
      }).length,
  );

for (const [size, viewport, results] of [
  ["a phone", PHONE, 1],
  ["a desktop", { width: 1440, height: 900 }, 3],
] as const) {
  test(`the first screen of ${size} holds one main action and ${results} of the three results`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/", { waitUntil: "networkidle" });
    expect(await wholeOnScreen(page, "main a[href*='/contact']")).toBe(1);
    expect(await wholeOnScreen(page, "[data-testid=hero-results] li")).toBe(results);
  });
}

for (const [name, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", PHONE],
] as const) {
  test(`the first screen keeps its place while the results load (${name})`, async ({ browser }) => {
    // A French browser: at an address without a language the app draws French first, then an English browser's words.
    const page = await browser.newPage({ locale: "fr-CA", viewport });
    await page.addInitScript(() => {
      const seen = globalThis as unknown as { shifts: number };
      seen.shifts = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
          seen.shifts += e.hadRecentInput ? 0 : e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByTestId("hero-results").getByRole("listitem")).toHaveCount(3);
    expect(await page.evaluate(() => (globalThis as unknown as { shifts: number }).shifts)).toBeLessThan(0.02);
    await page.close();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`axe finds nothing (${name}, ${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.setViewportSize(viewport);
      for (const path of PAGES) {
        await page.goto(path, { waitUntil: "networkidle" });
        expect(await violations(page)).toEqual([]);
      }
    });
  }
}

test("axe finds nothing with the phone panel open", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("header button[aria-expanded=false]").last().click();
  await expect(page.locator("header a[href='/catalogue']").last()).toBeVisible();
  // The panel fades in: its colours are judged once it has settled.
  await expect.poll(() => violations(page)).toEqual([]);
});

test("under reduced motion every result is a still, none is missing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByTestId("hero-results").getByRole("img")).toHaveCount(3);
  expect(await page.evaluate(() => [...document.querySelectorAll("video")].filter((v) => !v.paused).length)).toBe(0);
  for (const id of SECTIONS) await expect(page.locator(id)).toBeVisible();
});

test.describe("with JavaScript off", () => {
  test.use({ javaScriptEnabled: false });

  test("every section of the home is visible", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const id of SECTIONS) {
      await expect(page.locator(id)).toBeVisible();
      await expect(page.locator(id)).toHaveCSS("opacity", "1");
    }
  });
});
