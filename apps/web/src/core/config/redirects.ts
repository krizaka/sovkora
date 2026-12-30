/**
 * The public addresses that moved or were removed, each answered with a 308 (permanent, method kept) so no link, no
 * bookmark and no search result 404s (epic krizaka/orazaka-web-client#231). `next.config.ts` reads this list;
 * `src/__tests__/public-routes.test.ts` checks that every target exists.
 */
export interface Redirect {
  source: string;
  destination: string;
  permanent: boolean;
  has?: { type: "host"; value: string }[];
}

const LOCALE_PREFIXES = ["fr", "en"] as const;
/** The public page of the packs (`PACKS_PATH` of the bar). */
const PACKS_PAGE = "/catalogue";
/** The page that stays for what the retired internals pages used to say (krizaka-internal#8040). */
const CONCEPTS_DOC = "/docs/concepts";

/**
 * Addresses that are a page of the signed-in app: a config redirect would also hit a session, so the proxy answers 308
 * only to a visitor without one (`/packs` is « Plan & packs » once signed in).
 */
export const SIGNED_OUT_REDIRECTS: readonly { source: string; destination: string }[] = [
  { source: "/packs", destination: PACKS_PAGE },
];

/** Removed on 2026-10-21 (#231): feature tours, the gallery, the models catalogue, three marketing or stub docs. */
export const REMOVED_PUBLIC: readonly { source: string; destination: string }[] = [
  { source: "/features", destination: "/#studios" },
  { source: "/features/:id", destination: "/#studios" },
  { source: "/gallery", destination: "/#studios" },
  { source: "/models", destination: "/docs/models" },
  { source: "/infrastructure", destination: "/" },
  { source: "/docs/business-playbook", destination: "/docs/101" },
  { source: "/docs/cinematic-shorts", destination: PACKS_PAGE },
  { source: "/docs/use-cases", destination: "/docs/studio-guide" },
  // The packs have their public page again (krizaka-internal#3339), in the language of the address.
  ...LOCALE_PREFIXES.map((l) => ({ source: `/${l}/packs`, destination: `/${l}${PACKS_PAGE}` })),
];

/**
 * Removed on 2026-10-22 (the docs' short path, krizaka/orazaka#351): the pages that repeated the Concepts page or the
 * architecture reference. They stay generated on GitHub; the reading path no longer carries them.
 */
const CONCEPTS_PAGES = ["glossary", "core"] as const;
const ARCHITECTURE_PAGES = [
  "interceptors",
  "interface-contracts",
  "business",
  "repositories",
  "governance",
  "adrs",
] as const;
export const REMOVED_DOCS: readonly { source: string; destination: string }[] = [
  ...CONCEPTS_PAGES.map((slug) => ({ source: `/docs/${slug}`, destination: "/docs/concepts" })),
  ...ARCHITECTURE_PAGES.map((slug) => ({ source: `/docs/${slug}`, destination: CONCEPTS_DOC })),
  // Unpublished on 2026-10-23 (the essential only): each to the page that covers it for a reader.
  { source: "/docs/tools", destination: CONCEPTS_DOC },
  { source: "/docs/automation", destination: CONCEPTS_DOC },
  { source: "/docs/jobs", destination: CONCEPTS_DOC },
  { source: "/docs/admin", destination: CONCEPTS_DOC },
  { source: "/docs/mobile-guide", destination: "/docs/mobile" },
  { source: "/docs/licensing", destination: "/" },
];

/**
 * Retired on 2026-12-30 (krizaka-internal#8040): the products turn private, so the pages that describe how it runs (the services,
 * the install, the CLI, the worker protocol, the measured runs, the architecture) and the source-code page leave the site.
 * Each answers 308 to a page that stays, in the language of the address.
 */
const RETIRED_INTERNALS: readonly { source: string; destination: string }[] = [
  { source: "/docs/architecture", destination: CONCEPTS_DOC },
  { source: "/docs/self-hosting", destination: CONCEPTS_DOC },
  { source: "/docs/cli", destination: CONCEPTS_DOC },
  { source: "/docs/worker-protocol", destination: CONCEPTS_DOC },
  { source: "/docs/measured-runs", destination: "/docs/models" },
  { source: "/docs/packs", destination: PACKS_PAGE },
  { source: "/docs/api", destination: CONCEPTS_DOC },
  { source: "/docs/auth", destination: CONCEPTS_DOC },
  { source: "/open-source", destination: "/" },
].flatMap((r) => [
  r,
  ...LOCALE_PREFIXES.map((l) => ({
    source: `/${l}${r.source}`,
    destination: `/${l}${r.destination === "/" ? "" : r.destination}`,
  })),
]);

/** Older renames, kept (their targets are the pages that stay). */
const RENAMED: readonly { source: string; destination: string }[] = [
  // The mobile guide is a section of the documentation; the docs' pages were renamed (slugs without underscores).
  { source: "/mobile", destination: "/docs/mobile" },
  { source: "/docs/api_reference", destination: CONCEPTS_DOC },
  { source: "/docs/interface_contracts", destination: CONCEPTS_DOC },
  { source: "/docs/worker_protocol", destination: CONCEPTS_DOC },
  { source: "/docs/business_implementation", destination: "/docs/101" },
  { source: "/docs/use_cases", destination: "/docs/studio-guide" },
  // The signed-in app's addresses say the section's name (docs/ux/information-architecture.md of the workspace).
  { source: "/dashboard/jobs", destination: "/jobs" },
  { source: "/profile", destination: "/settings" },
];

export const PUBLIC_REDIRECTS: readonly Redirect[] = [
  // The contact form lives on krizaka.com.
  {
    source: "/contact",
    destination: "https://www.krizaka.com/en/contact?topic=sovkora&source=sovkora-app",
    permanent: true,
  },
  {
    source: "/fr/contact",
    destination: "https://www.krizaka.com/fr/contact?topic=sovkora&source=sovkora-app",
    permanent: true,
  },
  {
    source: "/en/contact",
    destination: "https://www.krizaka.com/en/contact?topic=sovkora&source=sovkora-app",
    permanent: true,
  },
  ...[...REMOVED_PUBLIC, ...REMOVED_DOCS, ...RETIRED_INTERNALS, ...RENAMED].map((r) => ({ ...r, permanent: true })),
  // Not on admin.sovkora.com: /billing is a section of the operator console there (src/console), served by the proxy.
  {
    source: "/billing",
    has: [{ type: "host", value: String.raw`(?!admin\.).*` }],
    destination: "/usage",
    permanent: true,
  },
];
