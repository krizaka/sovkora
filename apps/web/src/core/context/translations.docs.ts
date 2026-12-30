/**
 * @file translations.docs.ts
 * @description The words around the documentation (hub, sidebar, article chrome, the text version of the schemas), en and
 * fr. The pages' own text is the source docs of the Sovkora repository (English): it is synced, never translated here.
 */
type Locale = "en" | "fr";

import type { GroupId, JourneyId } from "@/core/constants/docs-journeys";

export interface DocsJourneyCopy {
  title: string;
  blurb: string;
  /** What the card's first link says. */
  start: string;
}

export interface DocsDiagramLabels {
  sequence: string;
  states: string;
  architecture: string;
  participants: string;
  reply: string;
  step: string;
  usedBy: string;
  uses: string;
  calls: string;
  calledBy: string;
  none: string;
  initial: string;
  final: string;
  terminal: string;
  repository: string;
  role: string;
  owner: string;
  moduleMap: string;
}

export interface DocsDictionary {
  meta: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  lead: string;
  /** The lead of the public export's hub, which publishes a part of the pages (no quickstart, no reference). */
  publicLead: string;
  /** The hub's recording (content/media-registry.json, page `docs`, role `lead`): its heading, its line and the guide it leads to. */
  media: { title: string; lead: string; cta: string };
  searchLabel: string;
  searchPlaceholder: string;
  searchEmpty: string;
  searchHint: string;
  journeysTitle: string;
  journeys: Record<JourneyId, DocsJourneyCopy>;
  groups: Record<GroupId, string>;
  popularTitle: string;
  modelsTitle: string;
  modelsLine: string;
  promiseLabel: string;
  promise: string;
  home: string;
  sidebarLabel: string;
  breadcrumbLabel: string;
  onThisPage: string;
  previous: string;
  next: string;
  generated: string;
  englishOnly: string;
  audience: Record<string, string>;
  copy: string;
  copied: string;
  diagrams: DocsDiagramLabels;
}

export const docs: Record<Locale, DocsDictionary> = {
  en: {
    meta: "Documentation — {brand}",
    metaDescription:
      "{brand}'s documentation on a short path: a five-minute quickstart, one page of concepts, short guides, and a generated reference.",
    eyebrow: "Documentation",
    title: "Quickstart, concepts, guides.",
    lead: "Read the first two sections and you can run {brand}. The reference is generated from the code, so it cannot drift from what runs.",
    publicLead:
      "The guides published here describe what runs today. {brand} is in development: other pages join once they are reviewed.",
    media: {
      title: "A Studio, from start to finish",
      lead: "Recorded by our tests on the phone app, with demo data: a sentence typed, the run followed, the image with its model.",
      cta: "Read the Studio guide",
    },
    searchLabel: "Search the documentation",
    searchPlaceholder: "Search: Studios, models, security…",
    searchEmpty: "Nothing matches. Try a shorter word, or pick a journey below.",
    searchHint: "Pages and their headings",
    journeysTitle: "Where do you want to go?",
    journeys: {
      start: {
        title: "Start",
        blurb: "Five minutes to your first answer, then the whole model on one page.",
        start: "Open the quickstart",
      },
      guides: {
        title: "Guides",
        blurb: "One task each, short: install, run a Studio, decide what is refused, use the phone app.",
        start: "Run a Studio",
      },
      reference: {
        title: "Reference",
        blurb: "The supported models and the security policy.",
        start: "See the models",
      },
    },
    groups: { integrate: "Integrate", platform: "The platform", policies: "Policies and apps" },
    popularTitle: "Most read",
    modelsTitle: "Supported models",
    modelsLine: "Every model {brand} supports: what it does, where it runs, its licence and context window.",
    promiseLabel: "Our promise",
    promise:
      "Every reference page is generated from the code. If a page is wrong, the code is, or the generator is — and we fix it at the source, never in the page.",
    home: "Docs",
    sidebarLabel: "Pages of the documentation",
    breadcrumbLabel: "Breadcrumb",
    onThisPage: "On this page",
    previous: "Previous",
    next: "Next",
    generated: "Generated from the code",
    englishOnly: "Page text in English",
    audience: {
      everyone: "For everyone",
      operator: "For operators",
      developer: "For developers",
      "decision-maker": "For decision-makers",
    },
    copy: "Copy",
    copied: "Copied",
    diagrams: {
      sequence: "Sequence — text version",
      states: "States — text version",
      architecture: "Architecture",
      participants: "Participants",
      reply: "replies to",
      step: "Step",
      usedBy: "Used by",
      uses: "Uses",
      calls: "Calls",
      calledBy: "Called by",
      none: "None",
      initial: "start",
      final: "end",
      terminal: "Terminal",
      repository: "Repository",
      role: "Role",
      owner: "Owner",
      moduleMap: "The module map is listed in the tables of this page.",
    },
  },
  fr: {
    meta: "Documentation — {brand}",
    metaDescription:
      "La documentation de {brand} sur un chemin court : un démarrage en cinq minutes, une page de concepts, des guides courts et une référence générée.",
    eyebrow: "Documentation",
    title: "Démarrage, concepts, guides.",
    lead: "Lisez les deux premières sections et vous pouvez faire tourner {brand}. La référence est générée depuis le code : elle ne peut pas s'éloigner de ce qui tourne.",
    publicLead:
      "Les guides publiés ici décrivent ce qui tourne aujourd'hui. {brand} est en développement : d'autres pages s'ajoutent une fois relues.",
    media: {
      title: "Un Studio, du début à la fin",
      lead: "Enregistré par nos tests sur l'app mobile, avec des données de démonstration : une phrase tapée, l'exécution suivie, l'image avec son modèle.",
      cta: "Lire le guide des Studios",
    },
    searchLabel: "Rechercher dans la documentation",
    searchPlaceholder: "Rechercher : Studios, modèles, sécurité…",
    searchEmpty: "Aucun résultat. Essayez un mot plus court, ou choisissez un parcours ci-dessous.",
    searchHint: "Pages et leurs titres",
    journeysTitle: "Où voulez-vous aller ?",
    journeys: {
      start: {
        title: "Démarrer",
        blurb: "Cinq minutes pour votre première réponse, puis tout le modèle sur une page.",
        start: "Ouvrir le démarrage",
      },
      guides: {
        title: "Guides",
        blurb: "Une tâche chacun, court : installer, lancer un Studio, décider ce qui est refusé, l'app mobile.",
        start: "Lancer un Studio",
      },
      reference: {
        title: "Référence",
        blurb: "Les modèles pris en charge et la politique de sécurité.",
        start: "Voir les modèles",
      },
    },
    groups: { integrate: "Intégrer", platform: "La plateforme", policies: "Politiques et apps" },
    popularTitle: "Les plus lues",
    modelsTitle: "Modèles pris en charge",
    modelsLine:
      "Chaque modèle que {brand} prend en charge : ce qu'il fait, où il tourne, sa licence et sa fenêtre de contexte.",
    promiseLabel: "Notre promesse",
    promise:
      "Chaque page de référence est générée depuis le code. Si une page est fausse, le code l'est, ou le générateur — et on corrige à la source, jamais dans la page.",
    home: "Docs",
    sidebarLabel: "Pages de la documentation",
    breadcrumbLabel: "Fil d'Ariane",
    onThisPage: "Sur cette page",
    previous: "Précédent",
    next: "Suivant",
    generated: "Générée depuis le code",
    englishOnly: "Texte en anglais",
    audience: {
      everyone: "Pour tous",
      operator: "Pour les exploitants",
      developer: "Pour les développeurs",
      "decision-maker": "Pour les décideurs",
    },
    copy: "Copier",
    copied: "Copié",
    diagrams: {
      sequence: "Séquence — version texte",
      states: "États — version texte",
      architecture: "Architecture",
      participants: "Participants",
      reply: "répond à",
      step: "Étape",
      usedBy: "Utilisé par",
      uses: "Utilise",
      calls: "Appelle",
      calledBy: "Appelé par",
      none: "Aucun",
      initial: "début",
      final: "fin",
      terminal: "Terminal",
      repository: "Dépôt",
      role: "Rôle",
      owner: "Propriétaire",
      moduleMap: "La carte des modules est listée dans les tableaux de cette page.",
    },
  },
};
