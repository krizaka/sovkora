"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@krizaka/query";

/** Listing metadata for an inbound API key (never carries the plaintext secret). */
export interface ApiKeyInfo {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Per-user cap, mirrored from the backend {@code ApiKeyService.MAX_KEYS_PER_USER}. */
export const MAX_API_KEYS = 10;

/** Why the last creation failed: the cap was reached, or anything else. */
export type CreateFailure = "limit" | "generic";

interface UseApiKeys {
  isLoading: boolean;
  keys: ApiKeyInfo[];
  /** The reason of the last refused creation; read it only after `create` rejected. */
  failure: CreateFailure;
  /** Creates a key and resolves with its secret; rejects when the API refuses. */
  create: (name: string) => Promise<{ token: string }>;
  remove: (id: string) => Promise<void>;
}

const API_KEYS_KEY = ["api-keys"] as const;

/**
 * Owns the inbound API-key list and its two actions for {@link ApiKeysTab}. The API returns the plaintext secret
 * exactly once (on create): it goes to the caller and is never kept here — the list only ever tracks metadata.
 *
 * @param fetchHeaders - Async factory for authenticated request headers.
 */
export function useApiKeys(fetchHeaders: () => Promise<Record<string, string>>): UseApiKeys {
  const [failure, setFailure] = React.useState<CreateFailure>("generic");

  const queryClient = useQueryClient();
  // Keys are optional: a failed call leaves the list empty.
  const list = useQuery({
    queryKey: API_KEYS_KEY,
    queryFn: async () => {
      const res = await fetch("/api/v1/api-keys", { headers: await fetchHeaders() });
      if (!res.ok) throw new Error(`api-keys ${res.status}`);
      return (await res.json()) as ApiKeyInfo[];
    },
  });

  // A list asked for before the creation would come back without the new key: drop it, then ask again.
  const refresh = async () => {
    await queryClient.cancelQueries({ queryKey: API_KEYS_KEY });
    await queryClient.invalidateQueries({ queryKey: API_KEYS_KEY });
  };

  const create = async (name: string) => {
    setFailure("generic");
    const res = await fetch("/api/v1/api-keys", {
      method: "POST",
      headers: await fetchHeaders(),
      body: JSON.stringify({ name }),
    });
    if (!res.ok) {
      if (res.status === 409) {
        setFailure("limit");
      }
      throw new Error(`api-keys ${res.status}`);
    }
    const created = (await res.json()) as { key: string };
    // Not awaited: the secret is shown once, so nothing may come between the answer and the screen.
    void refresh();
    return { token: created.key };
  };

  const remove = async (id: string) => {
    queryClient.setQueryData<ApiKeyInfo[]>(API_KEYS_KEY, (prev) => (prev ?? []).filter((key) => key.id !== id));
    try {
      await fetch(`/api/v1/api-keys/${id}`, {
        method: "DELETE",
        headers: await fetchHeaders(),
      });
    } catch {
      // Best-effort delete — the row is already gone from the UI.
    }
  };

  return { isLoading: list.isPending, keys: list.data ?? [], failure, create, remove };
}
