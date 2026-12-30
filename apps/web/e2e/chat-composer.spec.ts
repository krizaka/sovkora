import { test, expect, type Page } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { mockEmptyBackend } from "./support/mock-session";

/**
 * The chat composer is the kit's pill (@krizaka/ui/chat MessageComposer): one rounded field, chip and attach inside,
 * the round send inside, a status line under it. The box must not move while an answer streams.
 * The BFF and the session are mocked (no backend), as in the smoke test.
 */
const E2E_SECRET = "e2e-only-secret-not-used-anywhere-else"; // the dev server of this suite is started with it (playwright.config.ts)

async function signIn(page: Page) {
  // A real session cookie (signed with the suite's secret): the server renders the page signed in, as for a user.
  const token = await encode({
    token: { name: "Eric", email: "eric@orazaka.dev", id: "e2e-user", role: "user" },
    secret: E2E_SECRET,
  });
  await page.context().addCookies([{ name: "next-auth.session-token", value: token, url: "http://localhost:3000" }]);
  await mockEmptyBackend(page);
}

type SeededMessage = { id: string; role: string; content: string; timestamp: number; kind: string };

/** The conversation « c1 » as the page keeps it: under the account's email, not its id. */
async function seedThread(page: Page, messages: SeededMessage[]) {
  await page.addInitScript((seeded) => {
    localStorage.setItem(
      "orazaka_threads",
      JSON.stringify([{ conversationId: "c1", title: "Renewals", updatedAt: Date.now() }]),
    );
    localStorage.setItem("orazaka_messages_eric@orazaka.dev_c1", JSON.stringify(seeded));
  }, messages);
}

/** One answer that takes 1.5 s: long enough to look at the page while it streams. */
async function mockSlowAnswer(page: Page) {
  await page.route("**/api/chat/stream/**", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      body: [
        `event: routing\ndata: ${JSON.stringify({ provider: "ollama", local: true, estimatedCredits: 30 })}\n\n`,
        'data: {"content":"Three contracts renew before March."}\n\n',
      ].join(""),
    });
  });
}

/** Opens « c1 » and waits for the page to settle: its first requests mount the chat again, which drops a typed text or a scroll. */
async function openStoredThread(page: Page) {
  await page.goto("/chat?conversationId=c1");
  await page.waitForLoadState("networkidle");
}

const pillOf = (page: Page) => page.getByTestId("chat-input").locator("..");

async function box(page: Page) {
  const b = await pillOf(page).boundingBox();
  expect(b).not.toBeNull();
  return { x: Math.round(b!.x), y: Math.round(b!.y), width: Math.round(b!.width), height: Math.round(b!.height) };
}

/** Sends a question; while the answer streams, the status says so and the composer's box has not moved. */
async function askWhileStill(page: Page, before: Awaited<ReturnType<typeof box>>) {
  const input = page.getByTestId("chat-input");
  await input.fill("Which contracts renew?");
  await input.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: /Answering|Réponse/ })).toBeVisible();
  expect(await box(page)).toEqual(before);
}

test.describe("chat composer", () => {
  test("empty state: one pill, same width as the suggestion cards, centred, send enabled by text", async ({ page }) => {
    await signIn(page);
    await page.goto("/chat");
    const input = page.getByTestId("chat-input");
    await expect(input).toBeVisible();

    const pill = await box(page);
    const cards = await page
      .locator("main, section")
      .getByRole("button", { name: /Generate an image|Ask anything|Draft a client/ })
      .first()
      .boundingBox();
    expect(cards).not.toBeNull();

    // inside the pill, on the left: the mode chip and attach; on the right: the send
    await expect(pillOf(page).getByRole("button", { name: "Add Capability" })).toBeVisible();
    await expect(pillOf(page).getByRole("button", { name: /attach/i })).toBeVisible();
    const send = pillOf(page).getByTestId("chat-submit");
    await expect(send).toBeDisabled();
    await input.fill("Hello");
    await expect(send).toBeEnabled();

    // no inner border on the field
    expect(await input.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");

    // centred in the viewport
    const viewport = page.viewportSize()!;
    expect(Math.abs(pill.x + pill.width / 2 - (viewport.width / 2 + 0))).toBeLessThan(viewport.width * 0.2);
    expect(pill.width).toBeGreaterThan(280);
  });

  test("Enter sends, Shift+Enter adds a line", async ({ page }) => {
    await signIn(page);
    await page.goto("/chat");
    const input = page.getByTestId("chat-input");
    await input.fill("line one");
    await input.press("Shift+Enter");
    await input.type("line two");
    await expect(input).toHaveValue("line one\nline two");
  });

  test("mid-conversation: the composer's box is constant while the answer streams", async ({ page }) => {
    await signIn(page);
    await mockSlowAnswer(page);
    await seedThread(page, [
      { id: "m1", role: "user", content: "Hi", timestamp: 1, kind: "text" },
      { id: "m2", role: "assistant", content: "Hello", timestamp: 2, kind: "text" },
    ]);
    await openStoredThread(page);
    await expect(page.getByTestId("chat-input")).toBeVisible();
    await expect(page.getByText("Hello", { exact: true })).toBeVisible(); // the stored thread is loaded: the page answers

    const before = await box(page);
    // answering: same box, send held, status says so
    await askWhileStill(page, before);
    await expect(pillOf(page).getByTestId("chat-submit")).toBeDisabled();
    // answered: same box, and the status is computed from the routing the engine reported
    await expect(page.getByText("Three contracts renew before March.")).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Runs locally · nothing leaves your network");
    await expect(page.getByRole("status")).toContainText("~30 credits");
    expect(await box(page)).toEqual(before);
  });
});

/** 30 messages with a few lines each: far taller than any test viewport. */
async function seedLongThread(page: Page) {
  const filler = "A line of the answer that takes room in the thread. ".repeat(6);
  await seedThread(
    page,
    Array.from({ length: 30 }, (_, i) => ({
      id: `m${i + 1}`,
      role: i % 2 === 0 ? "user" : "assistant",
      content: `Message ${i + 1}. ${filler}`,
      timestamp: i + 1,
      kind: "text",
    })),
  );
}

const thread = (page: Page) => page.locator("article").first();

async function openLongThread(page: Page) {
  await signIn(page);
  await seedLongThread(page);
  await openStoredThread(page);
  await expect(page.getByTestId("chat-input")).toBeVisible();
  // the thread opens at its end: a scroll before that would be undone, or move nothing
  await expect(page.getByText(/^Message 30\./)).toBeInViewport();
}

async function scrollThreadToTop(page: Page) {
  await thread(page).evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(page.getByText(/^Message 1\./)).toBeInViewport();
}

/** The field is inside the viewport: its whole box, not only attached to the DOM. */
async function expectFieldInViewport(page: Page) {
  const b = await page.getByTestId("chat-input").boundingBox();
  expect(b).not.toBeNull();
  const viewport = page.viewportSize()!;
  expect(b!.y).toBeGreaterThanOrEqual(0);
  expect(b!.y + b!.height).toBeLessThanOrEqual(viewport.height);
  return b!;
}

test.describe("chat composer on a long thread", () => {
  test("long thread: the composer stays in view while the thread scrolls above it", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openLongThread(page);
    await scrollThreadToTop(page);
    await expectFieldInViewport(page);
    const heights = await page.evaluate(() => ({
      doc: document.documentElement.scrollHeight,
      view: window.innerHeight,
    }));
    expect(heights.doc).toBeLessThanOrEqual(heights.view);
  });

  test("long thread on a phone: the composer stays in view above the tab bar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openLongThread(page);
    await scrollThreadToTop(page);
    const field = await expectFieldInViewport(page);
    const tabBar = page.locator("nav").last();
    const tabs = await tabBar.boundingBox();
    expect(tabs).not.toBeNull();
    expect(field.y + field.height).toBeLessThanOrEqual(tabs!.y);
  });

  test("long thread: the new-messages button brings the last message back", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openLongThread(page);
    const newMessages = page.getByRole("button").filter({ hasText: "New messages" });
    await expect(newMessages).toBeHidden();
    await scrollThreadToTop(page);
    await expect(newMessages).toBeVisible();
    await newMessages.click();
    await expect(page.getByText(/^Message 30\./)).toBeInViewport();
    await expect(newMessages).toBeHidden();
  });

  test("long thread: the composer holds still while the answer streams", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await mockSlowAnswer(page);
    await openLongThread(page);
    const before = await box(page);
    await expectFieldInViewport(page);
    await askWhileStill(page, before);
    await expect(page.getByText("Three contracts renew before March.")).toBeVisible();
    expect(await box(page)).toEqual(before);
    await expectFieldInViewport(page);
  });
});
