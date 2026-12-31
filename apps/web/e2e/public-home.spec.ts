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
        const { top, bottom, height } = element.getBoundingClientRect();
        return height > 0 && top >= 0 && bottom <= innerHeight;
      }).length,
  );

test("the first screen of a desktop holds one main action and a whole picture", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  expect(await wholeOnScreen(page, "main a[href*='/contact']")).toBe(1);
  expect(await wholeOnScreen(page, "[data-testid=hero-results] li[data-active]")).toBe(1);
});

test("the first screen of a phone holds a whole picture, the main action right after it", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/", { waitUntil: "networkidle" });
  expect(await wholeOnScreen(page, "[data-testid=hero-results] li[data-active]")).toBe(1);
  const [pictures, action] = await Promise.all([
    page.getByTestId("hero-results").boundingBox(),
    page.locator("main a[href*='/contact']:visible").first().boundingBox(),
  ]);
  const gap = (action?.y ?? Infinity) - ((pictures?.y ?? 0) + (pictures?.height ?? 0));
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(PHONE.height / 4);
});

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
    await expect(page.getByTestId("hero-results").getByRole("listitem")).toHaveCount(1);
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
  await expect(page.getByTestId("hero-results").getByRole("img")).toHaveCount(1);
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

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [1366, 650],
] as const) {
  test(`an open film is large and whole (${width} x ${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/fr", { waitUntil: "networkidle" });
    for (const [name, share] of [
      ["La même scène", width * 0.8],
      ["Tous dehors", height * 0.4],
    ] as const) {
      await page.locator("#films").locator("xpath=ancestor::section[1]").getByRole("button", { name }).click();
      const film = page.getByRole("dialog").locator("video");
      await expect(film).toBeVisible();
      const box = await film.boundingBox();
      expect(box?.width, name).toBeGreaterThan(share);
      expect(box?.y, name).toBeGreaterThanOrEqual(0);
      const frame = await page.getByRole("dialog").evaluate((d) => [d.scrollHeight, d.clientHeight]);
      expect(frame[0], `${name}: nothing of it is cut`).toBeLessThanOrEqual(frame[1]);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  });
}

/** The parts that arrive, below the first screen: the state of each, and what the script has hidden. */
const arrivals = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main [data-reveal=section]")].map((section) => ({
      isBelow: section.getBoundingClientRect().top > innerHeight,
      isHidden: "unseen" in section.dataset,
    })),
  );

for (const [name, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", PHONE],
] as const) {
  test(`each section arrives once, when it is reached (${name})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/fr", { waitUntil: "networkidle" });
    const atFirst = await arrivals(page);
    expect(atFirst.length).toBeGreaterThan(6);
    for (const { isBelow, isHidden } of atFirst) {
      expect(isHidden).toBe(isBelow);
    }
    const contact = page.locator(".kz-heading:has(#contact)");
    await expect(contact).toHaveCSS("opacity", "0");
    await contact.scrollIntoViewIfNeeded();
    await expect(contact).toHaveCSS("opacity", "1");
    for (const section of await page.locator("main [data-reveal=section]").all()) {
      await section.scrollIntoViewIfNeeded();
    }
    await page.evaluate(() => scrollTo(0, 0));
    expect((await arrivals(page)).filter(({ isHidden }) => isHidden)).toEqual([]);
  });
}

test("under reduced motion everything is there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/fr", { waitUntil: "networkidle" });
  expect((await arrivals(page)).filter(({ isHidden }) => isHidden)).toEqual([]);
  const moving = await page.evaluate(
    () =>
      document.getAnimations().filter((a) => ["kz-write", "kz-rise"].includes((a as CSSAnimation).animationName))
        .length,
  );
  expect(moving).toBe(0);
  await expect(page.locator("[data-held]")).toHaveCount(0);
});

test("a film's length stays on one line on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/fr", { waitUntil: "networkidle" });
  const heights = await page
    .locator(".public-home-film-card > p")
    .evaluateAll((names) => names.map((name) => name.getBoundingClientRect().height));
  expect(heights).toHaveLength(2);
  for (const height of heights) {
    expect(height).toBeLessThan(36);
  }
});
