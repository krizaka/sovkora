"use client";

import { format, parseISO } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import { ApiKeysSection, type ApiKeyRow, type ApiKeysSectionLabels } from "@krizaka/ui/account-settings";
import { useTranslation } from "@/core/context/LocaleContext";
import type { TranslationDictionary } from "@/core/context/translations.types";
import { MAX_API_KEYS, useApiKeys, type ApiKeyInfo, type CreateFailure } from "@/features/profile/hooks/useApiKeys";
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

function sectionLabels(
  t: TranslationDictionary["apiKeys"],
  isLoading: boolean,
  failure: CreateFailure,
): ApiKeysSectionLabels {
  return {
    title: t.title,
    description: t.subtitle,
    empty: isLoading ? t.loading : t.emptyTitle,
    nameLabel: t.nameLabel,
    create: t.create,
    creating: t.creating,
    createFailed: failure === "limit" ? t.limitReached : t.createError,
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

/** API keys section — the user's personal access tokens, drawn by the shared section. */
export function ApiKeysTab() {
  const { t, locale } = useTranslation();
  const { isLoading, keys, failure, create, remove } = useApiKeys(useSettingsHeaders());

  return (
    <div className="flex flex-col gap-3">
      <ApiKeysSection
        keys={keys.map(toRow)}
        labels={sectionLabels(t.apiKeys, isLoading, failure)}
        formatDate={(iso) => format(parseISO(iso), "PP", { locale: locale === "fr" ? fr : enUS })}
        onCreate={create}
        onRevoke={(id) => void remove(id)}
      />
      {keys.length > 0 && (
        <p className="text-xs text-fg-muted">
          {keys.length} / {MAX_API_KEYS} {t.apiKeys.limitCaption}
        </p>
      )}
    </div>
  );
}
