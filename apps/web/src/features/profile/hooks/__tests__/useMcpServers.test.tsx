import { act, renderHook, waitFor } from "@testing-library/react";
import { queryWrapper } from "@/core/testing/queryWrapper";
import { useMcpServers } from "@/features/profile/hooks/useMcpServers";

jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({
    t: { settings: { mcpSuccess: "saved", mcpError: "error", mcpDeleteSuccess: "gone", mcpDeleteError: "no" } },
  }),
}));
jest.mock("@/core/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u-1", role: "user" } }) }));

describe("useMcpServers — a person saves their own server", () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => ({
      ok: true,
      status: 200,
      text: async () => "",
      json: async () => (init?.method === "POST" ? {} : []),
    }));
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("posts the server to the user endpoint without any userId: the server takes the owner from the session", async () => {
    const { result } = renderHook(() => useMcpServers(async () => ({ Authorization: "Bearer t" })), {
      wrapper: queryWrapper(),
    });
    act(() => {
      result.current.setServerLabel("Docs");
      result.current.setServerUrl("https://mcp.example.com/sse");
    });
    await act(async () => {
      await result.current.handleSaveServer();
    });
    await waitFor(() => expect(result.current.serverMessage).toBe("saved"));

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(post?.[0]).toBe("/api/v1/mcp/servers/user");
    expect(JSON.parse(post?.[1].body)).toEqual({
      label: "Docs",
      url: "https://mcp.example.com/sse",
      authToken: null,
      enabled: true,
    });
  });
});
