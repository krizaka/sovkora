/** @jest-environment node */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/v1/assets/[...path]/route";

jest.mock("@/core/auth/backend-token", () => ({ backendToken: jest.fn().mockResolvedValue("u1") }));

const get = (path: string[], headers: Record<string, string> = {}) =>
  GET(new NextRequest("http://web/api/v1/assets/x", { headers }), { params: Promise.resolve({ path }) });

describe("BFF assets proxy: path segments", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue(new Response("bytes", { status: 206 })) as never;
  });

  it.each([
    [[".."]],
    [["j-1", "..", "..", "..", "internal", "v1"]],
    [["%2e%2e", "f.mp4"]],
    [["j-1", "a%2fb"]],
    [["j-1", ""]],
  ])("refuses %j with a 400 and never calls the edge with the session token", async (path) => {
    const res = await get(path);
    expect(res.status).toBe(400);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("still streams a job's file with its range", async () => {
    const res = await get(["j-1", "clip 1.mp4"], { range: "bytes=0-" });
    expect(res.status).toBe(206);
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe("http://localhost:8080/api/v1/assets/j-1/clip%201.mp4");
    expect(init.headers).toEqual({ Authorization: "Bearer u1", Range: "bytes=0-" });
  });
});

describe("BFF assets proxy: errors to the client", () => {
  it("hides the internal message and gives a log id", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("connect ECONNREFUSED 10.1.2.3:8080")) as never;
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await get(["j-1", "f.mp4"]);
    const text = await res.text();
    log.mockRestore();
    expect(res.status).toBe(502);
    expect(text).not.toContain("10.1.2.3");
    expect(JSON.parse(text)).toEqual({
      error: "Upstream request failed",
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
  });
});
