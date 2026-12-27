/**
 * @file seo.ts
 * @description Search engines and AI assistants (the Krizaka family contract, scripts/check-seo-family.mjs): the public
 * origin, the crawlers the whole family welcomes, the JSON-LD that leads back to the Krizaka Organization, and
 * llms.txt / llms-full.txt (llmstxt.org). Structure only — the product words are the landing's own messages.
 */
import { publicHome } from "@/core/context/translations.publicHome";
import { PACK_RESULTS } from "@/features/landing/utils/pack-results";
import { listPages, plainText, readDoc } from "@/features/docs/utils/docs";

/** A page's words for `llms-full.txt`: its markdown, the schema blocks as their source text. */
function plainDoc(slug: string): string | undefined {
  const doc = readDoc(slug);
  return doc ? plainText(doc.body).trim() : undefined;
}

/** The public origin of this site (dev.sovkora.com: the real app, sign-up closed). */
export const SITE_URL = "https://dev.sovkora.com";
/** The public face of the product: every page's canonical points here, dev included (the dev host is never the canonical, krizaka-internal#3286). */
export const WWW_URL = "https://www.sovkora.com";
export const KRIZAKA_URL = "https://www.krizaka.com";
export const REPO_URL = "https://github.com/krizaka/sovkora";
/** The product's own licence (FSL-1.1-ALv2): the LICENSE file of its repository. */
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
/** The Krizaka Organization, defined by www.krizaka.com: every JSON-LD node of the family points back to it. */
export const ORG_ID = `${KRIZAKA_URL}/#organization`;

export const SITE_NAME = "Sovkora";
/** What the search result says: the name first, then the home's own promise (`t.publicHome.hero`, krizaka-internal#3339). */
export const SITE_TITLE = "Sovkora — pick a Studio, leave with a result";
export const SITE_TITLE_FR = "Sovkora : choisissez un Studio, repartez avec un résultat";
export const SITE_DESCRIPTION = publicHome.en.hero.lead.replace("{brand}", SITE_NAME);
export const SITE_DESCRIPTION_FR = publicHome.fr.hero.lead.replace("{brand}", SITE_NAME);

/** What the product does, in the home's words (each one is true of what runs). */
export const FEATURE_LIST = [
  "Studios that each do one job: an image, a video, a checked contract",
  "Packs that gather the Studios of one trade or need",
  "Chat in the same application",
  "Each job keeps its model, place and time",
];

/** The search bots and AI crawlers the whole family welcomes — the same list on every site. */
export const CRAWLERS = [
  "Googlebot",
  "Google-Extended",
  "Bingbot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  "anthropic-ai",
  "Applebot",
  "Applebot-Extended",
  "CCBot",
] as const;

/** What a crawler may not walk into: the signed-in workspace, the BFF and the account forms. */
export const PRIVATE_PATHS = [
  "/api/",
  "/dashboard",
  "/chat",
  "/jobs",
  "/usage",
  "/settings",
  "/interceptions",
  "/login",
  "/register",
  "/verify",
  "/forgot-password",
];

/** Every public page, in the order of the sitemap. */
export function publicPaths(): string[] {
  return [
    "/",
    "/catalogue",
    ...PACK_RESULTS.map(({ pack }) => `/catalogue/${pack}`),
    "/desktop",
    "/pricing",
    "/open-source",
    "/docs",
    ...listPages().map((d) => `/docs/${d.slug}`),
    "/privacy",
    "/terms",
  ];
}

const ORG = { "@type": "Organization", "@id": ORG_ID, name: "Krizaka", url: KRIZAKA_URL };

/** The site and the product it presents, both published by the Krizaka Organization, with no price, no requirement and no link to the code — for an origin (the dev app's own by default; the public export passes `WWW_URL`). */
export function siteJsonLd(origin: string = SITE_URL) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: `${origin}/`,
        name: SITE_NAME,
        inLanguage: ["en", "fr"],
        publisher: ORG,
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${origin}/#software`,
        name: SITE_NAME,
        url: `${origin}/`,
        description: SITE_DESCRIPTION,
        applicationCategory: "BusinessApplication",
        featureList: FEATURE_LIST,
        publisher: ORG,
        isPartOf: { "@id": `${origin}/#website` },
      },
    ],
  };
}

// A deployed product is independent: llms.txt names its publisher and nothing else of the family — no other product.
const familySection = () =>
  `## Publisher\n\n- [Krizaka](${KRIZAKA_URL}): the company that publishes Sovkora, a software studio in Montréal\n\nSitemap: ${WWW_URL}/sitemap.xml\n`;

export function llmsText(): string {
  const docs = listPages().map((d) => `- [${d.title}](${WWW_URL}/docs/${d.slug}): ${d.intro}`);
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION} A product of Krizaka (Montréal), source available under FSL-1.1-ALv2 ([licence](${LICENSE_URL})). Sign-in is closed on this development site.

## Key pages

- [Home](${WWW_URL}/): what the Studios make
- [Packs](${WWW_URL}/catalogue): the packs offered today, and the Studios of each
- [Mobile app](${WWW_URL}/docs/mobile): recordings and screenshots of the iOS and Android app
- [Sovkora for Mac](${WWW_URL}/desktop): the Sovkora Desktop test build for Apple Silicon — what it does today, requirements, download
- [Pricing and editions](${WWW_URL}/pricing): Community (the platform you run yourself, runs today), Business (soon), and Krizaka's Enterprise offer for anything custom
- [Source code](${WWW_URL}/open-source): the public repositories, the FSL-1.1-ALv2 licence line, self-hosting and how to contribute
- [Packs in the documentation](${WWW_URL}/docs/packs): the catalogue of installable offers, what each pack adds to the Studios, and how to write one
- [Models](${WWW_URL}/docs/models): the models Sovkora supports — what each does, where it runs, its licence and context window
- [Talk to the team](${KRIZAKA_URL}/en/contact?topic=sovkora): the contact form lives on krizaka.com

## Documentation

- [Documentation hub](${WWW_URL}/docs): architecture, packs and Studios, the API, administration, the CLI
${docs.join("\n")}
- Full text of the documentation: ${WWW_URL}/llms-full.txt

## Source

- [Sovkora repository](${REPO_URL}): the engine and its workspace (FSL-1.1-ALv2, [licence](${LICENSE_URL}))

${familySection()}`;
}

export function llmsFullText(): string {
  const docs = listPages().map(
    (d) => `\n---\n\n# ${d.title}\n\nURL: ${WWW_URL}/docs/${d.slug}\n\n${plainDoc(d.slug) ?? d.intro}\n`,
  );
  return `${llmsText().replace(/\n## Publisher[\s\S]*$/, "")}\n## Documentation (full text)\n${docs.join("")}\n---\n\n${familySection()}`;
}

export const LLMS_HEADERS = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" };
