#!/usr/bin/env node
// pnpm capture:public [out-public] [captures-dir] — captures the built public export (krizaka-internal#4625): serves the folder
// `pnpm build:public` wrote, opens each page of `captureList()` at its width and colour scheme with the repository's Playwright,
// and writes one full-page image each. A page that does not answer 200 fails the run; nothing is copied or installed.
import { createReadStream, mkdirSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

import { exportDirOf } from "./check-public-export.mjs";
import { captureList, captureName, urlPathOf } from "./public-capture.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".txt": "text/plain",
};

/** The addresses of the export and their files, listed once (`/fr/docs/` and `/fr/docs` → `fr/docs/index.html`): a request only picks a listed file, its text never becomes a path. */
function addressesOf(root) {
  const listed = readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const addresses = new Map();
  for (const entry of listed) {
    const file = join(entry.parentPath, entry.name);
    const address = `/${relative(root, file).split(sep).join("/")}`;
    const page = address.replace(/(?:index)?\.html$/, "");
    [address, page, page.replace(/\/$/, "")].forEach((name) => addresses.set(name, file));
  }
  return addresses;
}

function serve(root) {
  const addresses = addressesOf(root);
  return createServer((req, res) => {
    const file = addresses.get(decodeURIComponent((req.url ?? "/").split("?")[0]));
    if (!file) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
}

/** Scrolls to the bottom in steps (lazy images and reveal-on-scroll load), then back to the top. */
const scrollThrough = async () => {
  const step = Math.max(window.innerHeight - 100, 200);
  for (let y = 0; y < document.body.scrollHeight; y += step) {
    window.scrollTo(0, y);
    await new Promise((done) => setTimeout(done, 120));
  }
  window.scrollTo(0, 0);
};

/** Runs in the page, so it names nothing outside itself. The other theme's lazy capture is not drawn, so it never loads: it is not waited for. */
const imagesLoaded = async () => {
  const drawn = Array.from(document.images).filter((img) => img.checkVisibility());
  await Promise.allSettled(drawn.map((img) => img.decode()));
};

/** The page as a visitor sees it once read: scrolled through, back at the top, fonts and images loaded. */
async function settle(page) {
  await page.evaluate(scrollThrough);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate(imagesLoaded);
}

/** Captures one entry of the list; returns a failure message, or null. */
async function capture(browser, origin, outDir, entry) {
  const context = await browser.newContext({
    viewport: { width: entry.width, height: 900 },
    colorScheme: entry.scheme,
    reducedMotion: "reduce", // the home's scenes follow the scroll: without motion they all stand in the one image
  });
  try {
    const page = await context.newPage();
    const response = await page.goto(`${origin}${urlPathOf(entry.route)}`, { waitUntil: "networkidle" });
    if (response?.status() !== 200) {
      return `${entry.route} answered ${response?.status()}`;
    }
    await settle(page);
    await page.screenshot({ path: join(outDir, captureName(entry)), fullPage: true });
    return null;
  } finally {
    await context.close();
  }
}

async function captureAll(browser, origin, outDir) {
  const failures = [];
  for (const entry of captureList()) {
    const failure = await capture(browser, origin, outDir, entry);
    if (failure) {
      failures.push(failure);
    }
  }
  return failures;
}

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = exportDirOf(process.argv[2], appDir);
const outDir = resolve(appDir, process.argv[3] ?? "captures-public");
mkdirSync(outDir, { recursive: true });

const server = serve(root);
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
let failures;
try {
  failures = await captureAll(browser, origin, outDir);
} finally {
  await browser.close();
  server.close();
}
if (failures.length) {
  console.error(failures.map((f) => `✗ ${f}`).join("\n"));
  process.exit(1);
}
process.stdout.write(`${captureList().length} captures in ${outDir}\n`);
