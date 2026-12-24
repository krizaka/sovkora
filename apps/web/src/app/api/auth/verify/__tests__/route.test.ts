/** @jest-environment node */
import { POST } from "@/app/api/auth/verify/route";

describe("BFF verify proxy: errors to the client", () => {
  it("hides the internal message and gives a log id", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("connect ECONNREFUSED 10.1.2.3:8080")) as never;
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await POST(new Request("http://web/api/auth/verify", { method: "POST", body: '{"token":"t"}' }));
    const text = await res.text();
    log.mockRestore();
    expect(res.status).toBe(500);
    expect(text).not.toContain("10.1.2.3");
    expect(JSON.parse(text)).toEqual({
      error: "Upstream request failed",
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
  });
});
