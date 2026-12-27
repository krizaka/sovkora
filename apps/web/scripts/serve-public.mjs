#!/usr/bin/env node
// node scripts/serve-public.mjs [out-public] [port] — serves the export `pnpm build:public` wrote, on this machine only: what the
// captures and the browser journeys of the public site open (krizaka-internal#8544).
import { createReadStream, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { exportDirOf } from "./check-public-export.mjs";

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

/** A server of the built export, not listening yet. */
export function serve(root) {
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

const self = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === self) {
  const root = exportDirOf(process.argv[2], resolve(dirname(self), ".."));
  serve(root).listen(Number(process.argv[3] ?? 4173), "127.0.0.1");
}
