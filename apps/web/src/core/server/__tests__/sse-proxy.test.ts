/** @jest-environment node */
import { proxyEventStream } from "@/core/server/sse-proxy";
import type { NextRequest } from "next/server";

jest.mock("@/core/auth/backend-token", () => ({ backendToken: jest.fn() }));

import { backendToken } from "@/core/auth/backend-token";

const request = (body: string) => ({ json: async () => JSON.parse(body) }) as unknown as NextRequest;
const proxy = {
  path: "/api/v1/code",
  payload: ({ prompt, model }: { prompt: string; model?: string }) => ({ prompt, model }),
  log: "Code Stream",
};

describe("proxyEventStream", () => {
  afterEach(() => jest.restoreAllMocks());

  it("refuses a body that is not JSON, and a missing prompt, before looking at the session", async () => {
    expect((await proxyEventStream(request("not json"), proxy)).status).toBe(400);
    expect((await proxyEventStream(request("{}"), proxy)).status).toBe(400);
    expect(backendToken).not.toHaveBeenCalled();
  });

  it("requires a session", async () => {
    (backendToken as jest.Mock).mockResolvedValue(null);
    expect((await proxyEventStream(request('{"prompt":"hi"}'), proxy)).status).toBe(401);
  });

  it("forwards the prompt with the session JWT as bearer and pipes the event stream back", async () => {
    (backendToken as jest.Mock).mockResolvedValue("u1");
    const upstream = new Response("data: x\n\n", { status: 200 });
    const fetchMock = jest.spyOn(globalThis, "fetch").mockResolvedValue(upstream);
    const res = await proxyEventStream(request('{"prompt":"hi","model":"m"}'), proxy);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/api\/v1\/code$/);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer u1");
    expect(JSON.parse(init.body as string)).toEqual({ prompt: "hi", model: "m" });
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    expect(await res.text()).toBe("data: x\n\n");
  });

  it("abortsUpstreamWhenClientLeaves", async () => {
    (backendToken as jest.Mock).mockResolvedValue("u1");
    const fetchMock = jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response("data: x\n\n"));
    const client = new AbortController();
    const req = { json: async () => ({ prompt: "hi" }), signal: client.signal } as unknown as NextRequest;
    await proxyEventStream(req, proxy);
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.signal?.aborted).toBe(false);
    client.abort();
    expect(init.signal?.aborted).toBe(true);
  });

  it("cancelsReaderOnCancel", async () => {
    (backendToken as jest.Mock).mockResolvedValue("u1");
    const upstreamCancel = jest.fn();
    const upstream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("data: x\n\n"));
      },
      cancel: upstreamCancel,
    });
    jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(upstream, { status: 200 }));
    const res = await proxyEventStream(request('{"prompt":"hi"}'), proxy);
    const reader = (res.body as ReadableStream).getReader();
    await reader.read();
    await reader.cancel();
    expect(upstreamCancel).toHaveBeenCalledTimes(1);
  });

  it("answers the gateway's status when it refuses, and 500 when it is unreachable", async () => {
    (backendToken as jest.Mock).mockResolvedValue("u1");
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("no", { status: 503, statusText: "Unavailable" }));
    expect((await proxyEventStream(request('{"prompt":"hi"}'), proxy)).status).toBe(503);
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("connect ECONNREFUSED 10.1.2.3:8080"));
    const res = await proxyEventStream(request('{"prompt":"hi"}'), proxy);
    expect(res.status).toBe(500);
    // The cause stays in the server log under an id; the client never reads the internal message.
    expect(await res.json()).toEqual({
      error: "Upstream request failed",
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
  });
});
