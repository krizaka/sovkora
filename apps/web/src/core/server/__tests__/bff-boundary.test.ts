/** @jest-environment node */
import { getRouteMatcher } from "next/dist/shared/lib/router/utils/route-matcher";
import { getRouteRegex } from "next/dist/shared/lib/router/utils/route-regex";
import { backendPath, upstreamFailure } from "@/core/server/bff-boundary";

describe("backendPath", () => {
  it.each([
    [[".."]],
    [["jobs", "..", "..", "admin"]],
    [["."]],
    [["a/b"]],
    [["a\\b"]],
    [["%2e%2e"]],
    [["%2E%2e", "x"]],
    [["a%2fb"]],
    [["a%5Cb"]],
    [["a\u0000b"]],
    [[""]],
  ])("refuses %j: a parent step, a separator or an escape left after the router's decoding", (segments) => {
    expect(backendPath(segments)).toBeNull();
  });

  it("encodes each plain segment once", () => {
    expect(backendPath(["jobs", "j-1"])).toBe("jobs/j-1");
    expect(backendPath(["a b", "café"])).toBe("a%20b/caf%C3%A9");
  });

  // The guard trusts the router to decode a catch-all segment exactly once: a `%` still there after it is a
  // double-encoded name, and a legitimately encoded one (a space) arrives decoded and passes.
  it("matches what Next's router hands a catch-all route", () => {
    const match = getRouteMatcher(getRouteRegex("/api/v1/[...path]"));
    const segments = (pathname: string) => (match(pathname) as { path: string[] }).path;
    expect(backendPath(segments("/api/v1/jobs/a%20b"))).toBe("jobs/a%20b");
    expect(backendPath(segments("/api/v1/%2e%2e/admin"))).toBeNull();
    expect(backendPath(segments("/api/v1/%252e%252e/admin"))).toBeNull();
    expect(backendPath(segments("/api/v1/a%2Fb"))).toBeNull();
  });
});

describe("upstreamFailure", () => {
  afterEach(() => jest.restoreAllMocks());

  it("logs the cause under an id and gives the client the id only", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const res = upstreamFailure("GET /api/v1/jobs", new Error("connect ECONNREFUSED 10.1.2.3:8088"));
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(body).toEqual({ error: "Upstream request failed", id: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    expect(JSON.stringify(body)).not.toContain("10.1.2.3");
    const [line, cause] = log.mock.calls[0];
    expect(line).toContain(body.id);
    expect(line).toContain("GET /api/v1/jobs");
    expect(cause).toBeInstanceOf(Error);
  });

  it("answers the status the proxy names", () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(upstreamFailure("GET /api/v1/assets/j/f.mp4", "down", 502).status).toBe(502);
  });
});
