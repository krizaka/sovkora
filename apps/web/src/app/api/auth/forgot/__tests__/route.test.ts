/** @jest-environment node */
import { POST } from "@/app/api/auth/forgot/route";
import { expectHiddenFailure, upstreamDown } from "@/__tests__/helpers/bff-proxy";

const body = JSON.stringify({ email: "a@b.c" });
const req = () => new Request("http://web/api/auth/forgot", { method: "POST", body });

describe("POST /api/auth/forgot", () => {
  it("relays the address to the identity service without a session", async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        new Response('{"error":"no"}', { status: 400, headers: { "content-type": "application/json" } }),
      ) as never;
    const res = await POST(req());
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "no" });
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/auth\/forgot$/);
    expect(init.body).toBe(body);
  });

  it("answers 502 without the cause when the edge does not answer", async () => {
    upstreamDown();
    await expectHiddenFailure(() => POST(req()), 502);
  });
});
