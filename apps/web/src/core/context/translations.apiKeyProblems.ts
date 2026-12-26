/**
 * @file translations.apiKeyProblems.ts
 * @description What the API keys settings say when something failed (en, fr): a list that could not be read, a key still alive.
 */
export interface ApiKeyProblemsDictionary {
  notLoaded: string;
  loadError: string;
  retry: string;
  revokeError: string;
}

export const apiKeyProblems = {
  en: {
    notLoaded: "Keys not loaded",
    loadError: "Your API keys could not be read.",
    retry: "Try again",
    revokeError: "The key “{name}” was not revoked: it still works. Please try again.",
  },
  fr: {
    notLoaded: "Clés non chargées",
    loadError: "Vos clés API n'ont pas pu être lues.",
    retry: "Réessayer",
    revokeError: "La clé « {name} » n'a pas été révoquée : elle fonctionne encore. Réessayez.",
  },
} as const satisfies Record<"en" | "fr", ApiKeyProblemsDictionary>;
