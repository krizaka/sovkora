"use client";

import { format, parseISO } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import { Alert } from "@krizaka/ui/alert";
import { Button } from "@krizaka/ui/button";
import { ApiKeysSection, type ApiKeyRow, type ApiKeysSectionLabels } from "@krizaka/ui/account-settings";
import { fill } from "@/core/context/fill";
import { useTranslation } from "@/core/context/LocaleContext";
import type { ApiKeyProblemsDictionary } from "@/core/context/translations.apiKeyProblems";
import type { TranslationDictionary } from "@/core/context/translations.types";
import { MAX_API_KEYS, useApiKeys, type ApiKeyInfo } from "@/features/profile/hooks/useApiKeys";
import { useSettingsHeaders } from "@/features/profile/hooks/useSettingsHeaders";

/** A Sovkora key never expires and is never rotated, and the API lists no revoked one: every listed key is active. */
const toRow = ({ id, name, keyPrefix, createdAt, lastUsedAt }: ApiKeyInfo): ApiKeyRow => ({
  id,
  name,
  hint: `${keyPrefix}…`,
  scopes: [],
  createdAt,
  lastUsedAt,
  expiresAt: null,
  revokedAt: null,
  status: "active",
});

type ApiKeysWords = TranslationDictionary["apiKeys"];
type ApiKeysState = ReturnType<typeof useApiKeys>;

/** What the section says in place of the list: it says that there is no key only when the API answered so. */
function emptyWords(t: TranslationDictionary, { isLoading, isUnread }: ApiKeysState): string {
  if (isUnread) return t.apiKeyProblems.notLoaded;
  return isLoading ? t.apiKeys.loading : t.apiKeys.emptyTitle;
}

const createFailedWords = (t: ApiKeysWords): Record<NonNullable<ApiKeysState["failure"]>, string> => ({
  limit: t.limitReached,
  generic: t.createError,
});

function sectionLabels(words: TranslationDictionary, state: ApiKeysState): ApiKeysSectionLabels {
  const t = words.apiKeys;
  return {
    title: t.title,
    description: t.subtitle,
    empty: emptyWords(words, state),
    nameLabel: t.nameLabel,
    create: t.create,
    creating: t.creating,
    createFailed: state.failure ? createFailedWords(t)[state.failure] : "",
    tokenTitle: t.revealTitle,
    tokenHelp: t.revealDesc,
    tokenLabel: t.tokenLabel,
    copy: t.copy,
    done: t.done,
    revoke: t.revoke,
    revokeLabel: (name) => `${t.revoke} ${name}`,
    createdOn: (date) => `${t.created}: ${date}`,
    lastUsed: (date) => (date ? `${t.lastUsed}: ${date}` : t.neverUsed),
    // The section asks for these words but never draws them here: see `toRow`, and there is no `onRotate`.
    status: { active: t.active, rotated: "", expired: "", revoked: "" },
    expiresOn: () => "",
    rotate: "",
    rotateLabel: () => "",
  };
}

/** What went wrong, said where a screen reader hears it: a list that could not be read, the keys that are still alive. */
function Problem({ t, state }: Readonly<{ t: ApiKeyProblemsDictionary; state: ApiKeysState }>) {
  if (state.isUnread) {
    const retry = (
      <Button size="sm" variant="secondary" loading={state.isReloading} onClick={state.reload}>
        {t.retry}
      </Button>
    );
    return (
      <Alert tone="danger" action={retry}>
        {t.loadError}
      </Alert>
    );
  }
  return state.unrevoked.map(({ id, name }) => (
    <Alert key={id} tone="danger">
      {fill(t.revokeError, { name })}
    </Alert>
  ));
}

/** API keys section — the user's personal access tokens, drawn by the shared section. */
export function ApiKeysTab() {
  const { t, locale } = useTranslation();
  const state = useApiKeys(useSettingsHeaders());

  return (
    <div className="flex flex-col gap-3">
      <Problem t={t.apiKeyProblems} state={state} />
      <ApiKeysSection
        keys={state.keys.map(toRow)}
        labels={sectionLabels(t, state)}
        formatDate={(iso) => format(parseISO(iso), "PP", { locale: locale === "fr" ? fr : enUS })}
        onCreate={state.create}
        onRevoke={state.remove}
      />
      {state.keys.length > 0 && (
        <p className="text-xs text-fg-muted">
          {state.keys.length} / {MAX_API_KEYS} {t.apiKeys.limitCaption}
        </p>
      )}
    </div>
  );
}
