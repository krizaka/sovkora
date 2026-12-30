/**
 * The publication manifest of dev.sovkora.com/docs — what is published from the Orazaka repository
 * (https://github.com/krizaka/orazaka), where each page sits in the reader's journey, and the words that introduce it.
 *
 * The pages' CONTENT is never written here: `node scripts/sync-docs.mjs <orazaka checkout>` copies it from the source
 * markdown (hand-written under `docs/`, generated under `docs/_generated/` by `orazaka docs sync`). A fact that is wrong or
 * unclear is fixed in the Orazaka repository, then re-synced. What lives here is only the allow-list (a doc that is not
 * listed stays internal), the order, the curated title and one-line intro, and the sections a page leaves out.
 *
 * Journeys (the hub and the sidebar follow them): start → guides → reference. The reading path is the first two; the
 * reference (generated from the code) is folded. Only what a reader needs is published (Oussama, 2026-10-23: « réduis la doc au
 * plus essentiel »): the internal inventories — tools, automation protocol, jobs, the admin dump, the
 * screen-by-screen mobile notes — stay in the Orazaka repository. A page the manifest does not list stays on GitHub; its old address
 * answers 308 (`REMOVED_DOCS` in src/core/config/redirects.ts). `clip` names a recording of `src/core/clips/clips.ts`.
 */

export const JOURNEYS = [
  { id: "start", icon: "rocket" },
  { id: "guides", icon: "sparkles" },
  { id: "packs", icon: "layers" },
  { id: "reference", icon: "code" },
];

/**
 * `source`: path in the Orazaka repository. `generated`: written from the code (the page says so, and "edit" leads to
 * the source file of the generator's input). `omit`: headings (prefix match) whose section is internal planning, left out.
 * `group`: a sub-heading of the reference in the sidebar.
 */
export const DOCS = [
  {
    slug: "101",
    journey: "start",
    order: 1,
    source: "docs/101.md",
    title: "Quickstart",
    intro: "Sovkora answering you in five minutes: get the app, ask, run a Studio.",
    audience: "everyone",
    clip: "take",
  },
  {
    slug: "concepts",
    journey: "start",
    order: 2,
    source: "docs/CONCEPTS.md",
    title: "Concepts",
    intro: "The whole model on one page: clients, engine, workers, packs, Studios and runs.",
    audience: "everyone",
    clip: "workspace",
  },

  {
    slug: "studio-guide",
    journey: "guides",
    order: 2,
    source: "docs/STUDIO_GUIDE.md",
    title: "Run a Studio",
    intro: "Install a Studio, run it from the web app or the terminal, read its result and its run record.",
    audience: "everyone",
    // A Studio run recorded by the tests under the product's name (content/media-registry.json; the web recording shows the retired name).
    clip: "phone-studio",
  },
  {
    slug: "content-policy",
    journey: "guides",
    order: 3,
    source: "docs/CONTENT_POLICY.md",
    title: "Content policy: you decide",
    intro: "What Orazaka refuses by itself, what you decide, and how a run is checked before a GPU second is spent.",
    audience: "everyone",
  },

  {
    slug: "api",
    journey: "reference",
    group: "integrate",
    order: 1,
    source: "docs/_generated/API_REFERENCE.md",
    generated: true,
    title: "API",
    intro: "Every REST endpoint of every service, with the authorisation rule that guards it.",
    audience: "developer",
  },
  {
    slug: "models",
    journey: "reference",
    group: "platform",
    order: 3,
    source: "docs/_generated/MODELS.md",
    generated: true,
    title: "Models",
    intro: "Every supported model: where it runs, its licence and its context window.",
    audience: "everyone",
  },
  {
    slug: "auth",
    journey: "reference",
    group: "policies",
    order: 1,
    source: "docs/AUTH.md",
    title: "Authentication and sessions",
    intro: "How identity, sessions and access control work, flow by flow.",
    audience: "operator",
  },
  {
    slug: "security",
    journey: "reference",
    group: "policies",
    order: 2,
    source: "SECURITY.md",
    title: "Security policy",
    intro: "How to report a vulnerability and which versions get fixes.",
    audience: "operator",
  },
];

/** The pages that are not a markdown file of the source: the hub links them, the sidebar lists them. */
export const SPECIAL = [
  {
    slug: "mobile",
    journey: "guides",
    order: 4,
    title: "The mobile app in four steps",
    intro: "Sign in, run a Studio, ask the model, follow your jobs: four screens, each explained.",
    audience: "everyone",
  },
];
