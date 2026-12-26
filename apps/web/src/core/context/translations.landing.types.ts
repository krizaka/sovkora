/**
 * @file translations.landing.types.ts
 * @description Shape of the copy the public pages share (`t.landing`). No import, so the dictionary type and the copy can both depend on it without a cycle.
 */

/** The words around a phone clip (`PhoneSection`), on the Download page. */
export interface PhoneWords {
  eyebrow: string;
  title: string;
  lead: string;
}

/** Copy the public pages share. */
export interface LandingDictionary {
  nav: {
    studios: string;
    packs: string;
    signIn: string;
    langLabel: string;
    openMenu: string;
    closeMenu: string;
    home: string;
    tryIt: string;
    openApp: string;
  };
  /** The honest status line on the sign-in, the same one Yomizaka and Akinaza say. */
  status: { development: string };
  phone: PhoneWords;
  closed: {
    title: string;
    body: string;
    docs: string;
    contact: string;
    home: string;
    signInBanner: string;
  };
  stage: {
    title: string;
    message: string;
    /** « code name: {code} »: the dev-deployment line under the commercial name. */
  };
  footer: {
    privacy: string;
    terms: string;
    contact: string;
    openSource: string;
    pricing: string;
    license: string;
    by: string;
    product: string;
    docsTitle: string;
    docs: string;
    download: string;
    api: string;
    cli: string;
    legal: string;
    /** The public export's footer (content/public-footer.json): its navigation's name, its columns and their links. */
    label: string;
    home: string;
    packs: string;
    publisher: string;
    publisherSite: string;
  };
}
