import { expect, test } from "@playwright/test";

/** A person who cannot sign in gets to the reset form, then from the e-mail's link to a new password (krizaka-internal#4144, #7885). */
test("the sign-in's forgot-password link opens the reset form", async ({ page }) => {
  await page.goto("/login");
  await page.locator('a[href="/forgot-password"]').click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(page.locator("#forgot-email")).toBeVisible();
});

test("the e-mail's link sets a new password", async ({ page }) => {
  let sent: unknown;
  await page.route("**/api/auth/reset", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 200, body: "" });
  });
  await page.goto("/reset-password?token=tok-1");
  await page.locator("#reset-password").fill("a long enough phrase");
  await page.locator("#reset-confirm-password").fill("a long enough phrase");
  await page.locator("#btn-reset-submit").click();
  await expect(page.getByRole("status").first()).toBeVisible();
  expect(sent).toEqual({ token: "tok-1", newPassword: "a long enough phrase" });
});
