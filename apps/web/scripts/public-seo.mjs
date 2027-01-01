// What a search engine and an AI assistant read first on the public site (krizaka-internal#7443): robots.txt, sitemap.xml and llms.txt, at the
// root of the export. They are written after the build, because a Next file would land under `/fr/` or `/en/` (each language has its base path).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { AI_CRAWLERS, jsonLd } from "./check-seo-family.mjs";
import { PUBLIC_ORIGIN, PUBLIC_ROOT_LOCALE } from "./public-root.mjs";
import { PUBLIC_ROUTES } from "./public-routes.mjs";

/** The three files, at the root of the export. */
export const SEO_FILES = ["robots.txt", "sitemap.xml", "llms.txt"];

/** The address a page declares as its own: the export serves folders, so it ends with a slash. */
export const publicUrl = (route) => `${PUBLIC_ORIGIN}${route}/`;

/** The page's file in the export. */
export const pageFile = (dir, route) => join(dir, ...route.split("/").filter(Boolean), "index.html");

/** Every crawler is welcome on every page: the public site has no account, so there is no path to close. */
export const robotsTxt = () =>
  [
    ...["*", ...AI_CRAWLERS].map((agent) => `User-agent: ${agent}\nAllow: /\n`),
    `Sitemap: ${PUBLIC_ORIGIN}/sitemap.xml\n`,
  ].join("\n");

/** The exported pages. No date: the build does not know when a page's words last changed. `/` is not listed, its canonical is `/en/`. */
export const sitemapXml = () =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...PUBLIC_ROUTES.map((route) => `  <url><loc>${publicUrl(route)}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");

/** The addresses a sitemap lists. */
export const sitemapUrls = (xml) =>
  xml
    .split("<loc>")
    .slice(1)
    .map((rest) => rest.slice(0, Math.max(rest.indexOf("</loc>"), 0)));

const plain = (text) =>
  text
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

/** The text between two marks of a page; a page without it stops the build, so llms.txt is never written with a hole. */
function between(html, start, end, what) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from + start.length);
  if (from < 0 || to < 0) {
    throw new Error(`llms.txt: no ${what}`);
  }
  return plain(html.slice(from + start.length, to));
}

/** llms.txt (llmstxt.org), written from the built pages: their own titles, the English home's description, its publisher. No second copy of the words. */
export function llmsTxt(out) {
  const page = (route) => readFileSync(pageFile(out, route), "utf8");
  const home = page(`/${PUBLIC_ROOT_LOCALE}`);
  const site = jsonLd(home).find((node) => node["@type"] === "WebSite");
  if (!site?.publisher?.url) {
    throw new Error("llms.txt: the home names no publisher");
  }
  const pages = PUBLIC_ROUTES.map((route) => {
    const title = between(page(route), "<title>", "</title>", `title on ${route}`);
    return `- [${title}](${publicUrl(route)})`;
  });
  return [
    `# ${site.name}`,
    "",
    `> ${between(home, '<meta name="description" content="', '"', "description on the home")}`,
    "",
    "## Pages",
    "",
    ...pages,
    "",
    "## Publisher",
    "",
    `- [${site.publisher.name}](${site.publisher.url})`,
    "",
  ].join("\n");
}

/** Writes the three files at the root of a built export. */
export function writeSeoFiles(out) {
  writeFileSync(join(out, "robots.txt"), robotsTxt());
  writeFileSync(join(out, "sitemap.xml"), sitemapXml());
  writeFileSync(join(out, "llms.txt"), llmsTxt(out));
}
