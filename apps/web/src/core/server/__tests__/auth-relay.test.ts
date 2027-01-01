/** @jest-environment node */
import { relayWithoutSession } from "@/core/server/auth-relay";

describe("relayWithoutSession", () => {
  it("names the visitor to identity", async () => {
    const call = jest.fn().mockResolvedValue(new Response(null, { status: 200 }));
    global.fetch = call as never;
    const headers = { "do-connecting-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.1" };
    await relayWithoutSession(
      new Request("http://web/api/auth/forgot", { method: "POST", headers, body: "{}" }),
      "/api/v1/auth/forgot",
    );
    expect(call.mock.calls[0][1].headers).toEqual({
      "Content-Type": "application/json",
      "X-Forwarded-For": "203.0.113.9",
    });
  });
});
