#!/usr/bin/env node
// pnpm capture:public [out-public] [captures-dir] — captures the built public export (krizaka-internal#4625): serves the folder
// `pnpm build:public` wrote, opens each page of `captureList()` at its width and colour scheme with the repository's Playwright,
// and writes one full-page image each. A page that does not answer 200 fails the run; nothing is copied or installed.
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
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

/** The file a request path names in the export (`/fr/docs/` → `fr/docs/index.html`), or null: a missing file answers 404. */
function fileOf(root, urlPath) {
  const base = resolve(root, `.${decodeURIComponent(urlPath.split("?")[0])}`);
  if (base !== root && !base.startsWith(root + sep)) {
    return null;
  }
  const isFile = (f) => existsSync(f) && statSync(f).isFile();
  return [base, join(base, "index.html"), `${base}.html`].find(isFile) ?? null;
}

function serve(root) {
  return createServer((req, res) => {
    const file = fileOf(root, req.url ?? "/");
    if (!file) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
}

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = exportDirOf(process.argv[2], appDir);
const outDir = resolve(appDir, process.argv[3] ?? "captures-public");
mkdirSync(outDir, { recursive: true });

const server = serve(root);
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const failures = [];
try {
  for (const capture of captureList()) {
    const context = await browser.newContext({
      viewport: { width: capture.width, height: 900 },
      colorScheme: capture.scheme,
    });
    const page = await context.newPage();
    const response = await page.goto(`${origin}${urlPathOf(capture.route)}`, { waitUntil: "networkidle" });
    if (response?.status() !== 200) {
      failures.push(`${capture.route} answered ${response?.status()}`);
    } else {
      await page.screenshot({ path: join(outDir, captureName(capture)), fullPage: true });
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
if (failures.length) {
  console.error(failures.map((f) => `✗ ${f}`).join("\n"));
  process.exit(1);
}
process.stdout.write(`${captureList().length} captures in ${outDir}\n`);
