"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@krizaka/query";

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
  /** The list was asked for and could not be read: what the account holds is not known. */
  isUnread: boolean;
  /** The list is being asked for again. */
  isReloading: boolean;
  reload: () => void;
  keys: ApiKeyInfo[];
  /** The reason of the last refused creation; `null` once a revocation made room under the cap. */
  failure: CreateFailure | null;
  /** The keys a revocation left alive, as the list still holds them. */
  unrevoked: ApiKeyInfo[];
  /** Creates a key and resolves with its secret; rejects when the API refuses. */
  create: (name: string) => Promise<{ token: string }>;
  remove: (id: string) => void;
}

const API_KEYS_KEY = ["api-keys"] as const;

/** The API answered, and refused. */
class ApiKeysRefusal extends Error {
  constructor(readonly status: number) {
    super(`api-keys ${status}`);
  }
}

/** One call to the API keys routes; an answer that is not a success throws. */
async function callApi(
  fetchHeaders: () => Promise<Record<string, string>>,
  { path = "", ...init }: RequestInit & { path?: string } = {},
): Promise<Response> {
  const res = await fetch(`/api/v1/api-keys${path}`, { ...init, headers: await fetchHeaders() });
  if (!res.ok) throw new ApiKeysRefusal(res.status);
  return res;
}

/**
 * Owns the inbound API-key list and its two actions for {@link ApiKeysTab}. The API returns the plaintext secret
 * exactly once (on create): it goes to the caller and is never kept here — the list only ever tracks metadata.
 *
 * @param fetchHeaders - Async factory for authenticated request headers.
 */
export function useApiKeys(fetchHeaders: () => Promise<Record<string, string>>): UseApiKeys {
  const [failure, setFailure] = React.useState<CreateFailure | null>("generic");
  const [refusedIds, setRefusedIds] = React.useState<readonly string[]>([]);

  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: API_KEYS_KEY,
    queryFn: async () => (await (await callApi(fetchHeaders)).json()) as ApiKeyInfo[],
  });

  // A list asked for before a change would come back without it: drop it, then ask again.
  const refresh = async () => {
    await queryClient.cancelQueries({ queryKey: API_KEYS_KEY });
    await queryClient.invalidateQueries({ queryKey: API_KEYS_KEY });
  };

  const create = async (name: string) => {
    setFailure("generic");
    try {
      const res = await callApi(fetchHeaders, { method: "POST", body: JSON.stringify({ name }) });
      const created = (await res.json()) as { key: string };
      // Not awaited: the secret is shown once, so nothing may come between the answer and the screen.
      void refresh();
      return { token: created.key };
    } catch (error) {
      if (error instanceof ApiKeysRefusal && error.status === 409) setFailure("limit");
      throw error;
    }
  };

  const revocation = useMutation({
    // Offline, a call fails now: the default holds it back in silence and revokes later.
    networkMode: "always",
    mutationFn: (id: string) => callApi(fetchHeaders, { method: "DELETE", path: `/${id}` }),
    onMutate: (id) => setRefusedIds((ids) => ids.filter((other) => other !== id)),
    onSuccess: async (_answer, id) => {
      await queryClient.cancelQueries({ queryKey: API_KEYS_KEY });
      queryClient.setQueryData<ApiKeyInfo[]>(API_KEYS_KEY, (prev) => prev?.filter((key) => key.id !== id));
      setFailure((last) => (last === "limit" ? null : last));
    },
    onError: (_error, id) => setRefusedIds((ids) => [...ids, id]),
    // The list, asked again, decides: a key it still holds still works, and one revoked elsewhere is no longer there.
    onSettled: refresh,
  });

  const keys = list.data ?? [];
  return {
    isLoading: list.isPending,
    isUnread: list.isLoadingError,
    isReloading: list.isFetching,
    reload: () => void list.refetch(),
    keys,
    failure,
    unrevoked: keys.filter((key) => refusedIds.includes(key.id)),
    create,
    remove: revocation.mutate,
  };
}
