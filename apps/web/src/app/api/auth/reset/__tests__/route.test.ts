/** @jest-environment node */
import { POST } from "@/app/api/auth/reset/route";

describe("POST /api/auth/reset", () => {
  it("relays the token and the new password to the identity service without a session", async () => {
    const edge = jest.fn().mockResolvedValue(new Response(null, { status: 200 }));
    global.fetch = edge as never;
    const body = JSON.stringify({ token: "t", newPassword: "a long enough phrase" });
    const res = await POST(new Request("http://web/api/auth/reset", { method: "POST", body }));
    expect(res.status).toBe(200);
    expect(edge).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/v1\/auth\/reset$/),
      expect.objectContaining({ method: "POST", body }),
    );
  });
});
