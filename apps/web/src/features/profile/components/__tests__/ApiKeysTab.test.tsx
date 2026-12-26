import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { translations } from "@/core/context/translations";
import { queryWrapper } from "@/core/testing/queryWrapper";
import { ApiKeysTab } from "@/features/profile/components/ApiKeysTab";
import type { ApiKeyInfo } from "@/features/profile/hooks/useApiKeys";

let mockLocale: "en" | "fr" = "en";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale }),
}));
jest.mock("@/features/profile/hooks/useSettingsHeaders", () => ({ useSettingsHeaders: () => async () => ({}) }));

const CI_KEY: ApiKeyInfo = {
  id: "key-1",
  name: "CI runner",
  keyPrefix: "orz_abcd",
  createdAt: "2026-11-05T12:00:00Z",
  lastUsedAt: null,
};

const answer = (status: number, body: unknown = null) => ({ ok: status < 400, status, json: async () => body });

/** The API as the screen sees it: a list that a creation adds to, and one answer for the creation. */
function openScreen({ keys = [] as ApiKeyInfo[], create = answer(201, { name: "Laptop", key: "orz_SECRET" }) } = {}) {
  let stored = keys;
  const fetchMock = jest.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "DELETE") return answer(204);
    if (init?.method !== "POST") return answer(200, stored);
    if (create.ok) stored = [...stored, { ...CI_KEY, id: "key-2", name: "Laptop" }];
    return create;
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  render(<ApiKeysTab />, { wrapper: queryWrapper() });
  return fetchMock;
}

const createKey = (name: string) => {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "Create API key" }));
};

describe("ApiKeysTab", () => {
  const realFetch = global.fetch;
  beforeEach(() => {
    mockLocale = "en";
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it("lists a key with its first characters, its dates and the count", async () => {
    openScreen({ keys: [CI_KEY] });
    expect(await screen.findByText("CI runner")).toBeInTheDocument();
    expect(screen.getByText("orz_abcd…")).toBeInTheDocument();
    expect(screen.getByText("Created: Nov 5, 2026 · Never used")).toBeInTheDocument();
    expect(screen.getByText("1 / 10 keys used")).toBeInTheDocument();
  });

  it("speaks French", async () => {
    mockLocale = "fr";
    openScreen({ keys: [{ ...CI_KEY, lastUsedAt: "2026-11-06T12:00:00Z" }] });
    expect(await screen.findByText(/Dernière utilisation: 6 nov\. 2026/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Révoquer CI runner" })).toBeInTheDocument();
  });

  it("says it is loading, then that there is no key", async () => {
    openScreen();
    expect(screen.getByText("Loading keys…")).toBeInTheDocument();
    expect(await screen.findByText("No API keys yet")).toBeInTheDocument();
  });

  it("shows the new secret once and refreshes the list", async () => {
    const fetchMock = openScreen();
    createKey("  Laptop ");
    expect(await screen.findByDisplayValue("orz_SECRET")).toBeInTheDocument();
    expect(await screen.findByText("Laptop")).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(post?.[1]?.body).toBe(JSON.stringify({ name: "Laptop" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByDisplayValue("orz_SECRET")).not.toBeInTheDocument();
  });

  it.each([
    ["the limit is reached", 409, "You've reached the maximum of 10 API keys. Revoke one to create another."],
    ["the server fails", 500, "Couldn't create the key. Please try again."],
  ])("says why no key was created when %s", async (_case, status, message) => {
    openScreen({ create: answer(status) });
    createKey("Laptop");
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("revokes a key", async () => {
    const fetchMock = openScreen({ keys: [CI_KEY] });
    fireEvent.click(await screen.findByRole("button", { name: "Revoke CI runner" }));
    await waitFor(() => expect(screen.queryByText("CI runner")).not.toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/api-keys/key-1", expect.objectContaining({ method: "DELETE" }));
  });
});
