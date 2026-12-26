/**
 * @file translations.landing.ts
 * @description Copy the public pages share (visitors without a session): the bar, the footer, the phone clip, the closed sign-in.
 * The home's own words are `translations.publicHome.ts`. Merged into the dictionary under `landing`. Every claim here is true of an
 * install today — nothing is promised that the product does not do.
 * Each message is written once for both languages, `w(en, fr)`, so the two locales cannot drift apart.
 */

import { LICENCE_ID } from "./translations.licence";
import type { Locale } from "./translations.types";
import type { LandingDictionary } from "./translations.landing.types";
import { localise, w } from "./words";

const WORDS = {
  nav: {
    studios: w("The Studios", "Les Studios"),
    packs: w("Packs", "Les packs"),
    signIn: w("Sign in", "Se connecter"),
    langLabel: w("Language", "Langue"),
    openMenu: w("Open the menu", "Ouvrir le menu"),
    closeMenu: w("Close the menu", "Fermer le menu"),
    home: w("{brand} home", "Accueil {brand}"),
    tryIt: w("Try {brand}", "Essayer {brand}"),
    openApp: w("Open the app", "Ouvrir l'app"),
  },
  status: {
    development: w(
      "In development: accounts are not open and nothing is for sale.",
      "En développement : les comptes ne sont pas ouverts et rien n'est en vente.",
    ),
  },
  phone: {
    eyebrow: w("On your phone", "Sur votre téléphone"),
    title: w("The same work, from your phone.", "Le même travail, depuis votre téléphone."),
    lead: w(
      "Sign in, describe what you need, follow the run, open the result. The phone app is the same {brand}, recorded here on a real device.",
      "Connectez-vous, décrivez ce qu'il vous faut, suivez le run, ouvrez le résultat. L'app mobile est le même {brand}, enregistrée ici sur un vrai appareil.",
    ),
  },
  closed: {
    title: w(
      "{brand} is in development — sign-in is closed on this site",
      "{brand} est en développement — la connexion est fermée sur ce site",
    ),
    body: w(
      "This is the public development site: you can read how {brand} works, watch it run and browse the documentation. Accounts are not open yet.",
      "Ceci est le site public de développement : vous pouvez lire comment {brand} fonctionne, le voir tourner et parcourir la documentation. Les comptes ne sont pas encore ouverts.",
    ),
    docs: w("Read the documentation", "Lire la documentation"),
    contact: w("Talk to us", "Nous parler"),
    home: w("Back to the home page", "Retour à l'accueil"),
    signInBanner: w(
      "Sign-in opens when {brand}'s dev services run.",
      "La connexion s'ouvre quand les services de développement de {brand} tournent.",
    ),
  },
  stage: {
    title: w("Development version", "Version de développement"),
    message: w(
      "Data can be reset at any time. This is not a commercial offer yet.",
      "Les données peuvent être réinitialisées à tout moment. Ce n'est pas encore une offre commerciale.",
    ),
  },
  footer: {
    privacy: w("Privacy", "Confidentialité"),
    terms: w("Terms", "Conditions"),
    contact: w("Contact", "Contact"),
    openSource: w("Source code", "Code source"),
    pricing: w("Pricing", "Tarifs"),
    license: w(`Licence: ${LICENCE_ID}`, `Licence ${LICENCE_ID}`),
    by: w("A Krizaka product", "Un produit Krizaka"),
    product: w("Product", "Produit"),
    docsTitle: w("Docs", "Docs"),
    docs: w("Documentation", "Documentation"),
    download: w("Download", "Télécharger"),
    api: w("API reference", "Référence de l'API"),
    cli: w("CLI", "CLI"),
    legal: w("Legal", "Légal"),
    label: w("Footer", "Pied de page"),
    home: w("Home", "Accueil"),
    packs: w("Packs", "Les packs"),
    publisher: w("Publisher", "Éditeur"),
    publisherSite: w("Krizaka", "Krizaka"),
  },
} as const;

export const landing: Record<Locale, LandingDictionary> = {
  en: localise(WORDS, 0),
  fr: localise(WORDS, 1),
};
