import { expect, test, type Page } from "@playwright/test";

/**
 * The public home under a thumb (krizaka-internal#8544): what is tapped brings a result the reader sees. The list of results
 * stands under the picture on a phone, so a pick used to change a picture that had left the screen.
 */
const PHONES = [
  { width: 360, height: 640 },
  { width: 390, height: 664 },
];

/** The words of every element that offers a result: each must lead to one (krizaka-internal#8544). */
const OFFER = /(see the|real) result|(voir le|résultat) (résultat|réel)/i;

/** Whether the shown result's picture is loaded and whole between the bar and the bottom of the screen. */
const resultIsSeen = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const figure = [...document.querySelectorAll<HTMLElement>("[data-testid^=result-]")].find((f) => f.offsetParent);
    const media = [...(figure?.querySelectorAll<HTMLImageElement | HTMLVideoElement>("img, video") ?? [])].at(-1);
    if (!media) return "no result";
    const { top, bottom } = media.getBoundingClientRect();
    const still = figure?.querySelector("img");
    const loaded = still ? still.naturalWidth > 0 : (media as HTMLVideoElement).poster !== "";
    if (!loaded) return "not loaded";
    return top >= bar && bottom <= innerHeight ? "seen" : `out of view: ${Math.round(top)} to ${Math.round(bottom)}`;
  });

for (const locale of ["en-CA", "fr-CA"] as const) {
  for (const viewport of PHONES) {
    test.describe(`${locale}, ${viewport.width} px`, () => {
      test.use({ locale, viewport, hasTouch: true });

      test("a result picked in the list is seen", async ({ page }) => {
        await page.goto(locale === "fr-CA" ? "/fr" : "/en", { waitUntil: "networkidle" });
        const picks = page.locator("#studios").locator("xpath=ancestor::section[1]").getByRole("tab");
        const count = await picks.count();
        expect(count).toBeGreaterThan(1);
        for (let i = count - 1; i >= 0; i--) {
          // As a thumb finds it: the list in the middle of the screen, the picture above it.
          await picks.nth(i).evaluate((pick) => pick.scrollIntoView({ block: "center", behavior: "instant" }));
          await picks.nth(i).tap();
          await expect(picks.nth(i)).toHaveAttribute("aria-selected", "true");
          await expect.poll(() => resultIsSeen(page)).toBe("seen");
        }
      });

      test("the way to the Studios shows a result", async ({ page }) => {
        await page.goto(locale === "fr-CA" ? "/fr" : "/en", { waitUntil: "networkidle" });
        await page.locator("main a[href='#studios']").tap();
        await expect.poll(() => resultIsSeen(page)).toBe("seen");

        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.locator("header button[aria-expanded=false]").last().tap();
        await page.locator("header a[href='#studios']:visible").tap();
        await expect.poll(() => resultIsSeen(page)).toBe("seen");
      });

      test("everything that offers a result leads to one", async ({ page }) => {
        const root = locale === "fr-CA" ? "/fr" : "/en";
        for (const path of [`${root}/catalogue`, root]) {
          await page.goto(path, { waitUntil: "networkidle" });
          const offers = page.locator("main li").filter({ hasText: OFFER });
          const count = await offers.count();
          expect(count, path).toBeGreaterThan(0);
          for (let i = 0; i < count; i++) {
            const link = offers.nth(i).getByRole("link", { name: OFFER });
            const box = await link.boundingBox();
            expect(box?.height, `${path}: a target for a thumb`).toBeGreaterThanOrEqual(44);
            await link.tap();
            await expect(page).toHaveURL(/\/catalogue\/[a-z-]+\/?$/i);
            const player = page.getByTestId("pack-result");
            await expect(player).toBeInViewport();
            await player.getByRole("button").first().tap();
            // The film plays: its own time moves.
            await expect
              .poll(() => player.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 })
              .toBeGreaterThan(0);
            await page.goBack();
            await expect(page).toHaveURL(new RegExp(`${path}/?$`));
          }
        }
      });
    });
  }
}
