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

/** The API as the screen sees it: a list a creation adds to and a revocation takes from, and one answer for each of the two. */
function openScreen({
  keys = [] as ApiKeyInfo[],
  create = answer(201, { name: "Laptop", key: "orz_SECRET" }),
  revoke = async () => answer(204),
  list = (stored: ApiKeyInfo[]) => answer(200, stored),
} = {}) {
  let stored = keys;
  const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "DELETE") {
      const answered = await revoke();
      if (answered.ok) stored = stored.filter((key) => !url.endsWith(`/${key.id}`));
      return answered;
    }
    if (init?.method !== "POST") return list(stored);
    if (create.ok) stored = [...stored, { ...CI_KEY, id: "key-2", name: "Laptop" }];
    return create;
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  render(<ApiKeysTab />, { wrapper: queryWrapper() });
  return fetchMock;
}

const revokeKey = async (button = "Revoke CI runner") => {
  fireEvent.click(await screen.findByRole("button", { name: button }));
};
const NOT_REVOKED = "The key “CI runner” was not revoked: it still works. Please try again.";
const LIMIT = "You've reached the maximum of 10 API keys. Revoke one to create another.";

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
    ["the limit is reached", 409, LIMIT],
    ["the server fails", 500, "Couldn't create the key. Please try again."],
  ])("says why no key was created when %s", async (_case, status, message) => {
    openScreen({ create: answer(status) });
    createKey("Laptop");
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("revokes a key", async () => {
    const fetchMock = openScreen({ keys: [CI_KEY] });
    await revokeKey();
    await waitFor(() => expect(screen.queryByText("CI runner")).not.toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/api-keys/key-1", expect.objectContaining({ method: "DELETE" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["the API fails", async () => answer(500)],
    ["the API refuses", async () => answer(403)],
    ["the network fails", async () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("keeps the key and says that it still works when %s", async (_case, revoke) => {
    openScreen({ keys: [CI_KEY], revoke });
    await revokeKey();
    expect(await screen.findByRole("alert")).toHaveTextContent(NOT_REVOKED);
    expect(screen.getByText("CI runner")).toBeInTheDocument();
  });

  it("says at once that the key still works when the browser is offline", async () => {
    openScreen({ keys: [CI_KEY], revoke: async () => Promise.reject(new TypeError("Failed to fetch")) });
    await screen.findByText("CI runner");
    fireEvent(window, new Event("offline"));
    await revokeKey();
    const said = await screen.findByText(NOT_REVOKED).catch(() => null);
    fireEvent(window, new Event("online"));
    expect(said).not.toBeNull();
  });

  it("names every key that was not revoked, when two are refused at once", async () => {
    openScreen({ keys: [CI_KEY, { ...CI_KEY, id: "key-2", name: "Laptop" }], revoke: async () => answer(500) });
    await revokeKey();
    await revokeKey("Revoke Laptop");
    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(2));
    expect(screen.getByText(NOT_REVOKED)).toBeInTheDocument();
    expect(screen.getByText(NOT_REVOKED.replace("CI runner", "Laptop"))).toBeInTheDocument();
  });

  it("says in French that a key was not revoked", async () => {
    mockLocale = "fr";
    openScreen({ keys: [CI_KEY], revoke: async () => answer(500) });
    await revokeKey("Révoquer CI runner");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /La clé « CI runner » n'a pas été révoquée : elle fonctionne encore\. Réessayez\./,
    );
  });

  it("the message leaves when the second try revokes the key", async () => {
    const revoke = jest.fn().mockResolvedValueOnce(answer(500)).mockResolvedValue(answer(204));
    openScreen({ keys: [CI_KEY], revoke });
    await revokeKey();
    expect(await screen.findByText(NOT_REVOKED)).toBeInTheDocument();
    await revokeKey();
    await waitFor(() => expect(screen.queryByText("CI runner")).not.toBeInTheDocument());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a key already revoked elsewhere leaves the list without a message", async () => {
    let elsewhere = false;
    openScreen({
      keys: [CI_KEY],
      revoke: async () => {
        elsewhere = true;
        return answer(404);
      },
      list: (stored) => answer(200, elsewhere ? [] : stored),
    });
    await revokeKey();
    expect(await screen.findByText("No API keys yet")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says that the keys could not be read and tries again, never that there is none", async () => {
    let broken = true;
    openScreen({ keys: [CI_KEY], list: (stored) => (broken ? answer(500) : answer(200, stored)) });
    expect(await screen.findByRole("alert")).toHaveTextContent("Your API keys could not be read.");
    expect(screen.queryByText("No API keys yet")).not.toBeInTheDocument();
    broken = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("CI runner")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("the message about the limit leaves once a key is revoked", async () => {
    openScreen({ keys: [CI_KEY], create: answer(409) });
    await screen.findByText("CI runner");
    createKey("Laptop");
    expect(await screen.findByText(LIMIT)).toBeInTheDocument();
    await revokeKey();
    await waitFor(() => expect(screen.queryByText(LIMIT)).not.toBeInTheDocument());
  });
});
