/** @jest-environment node */
import { authOptions as consoleOptions } from "@/console/core/auth/auth-options";
import { authOptions } from "@/core/auth/auth-options";

jest.mock("next/headers", () => ({ headers: async () => new Headers({ "do-connecting-ip": "203.0.113.9" }) }));

const call = jest.fn();
beforeEach(() => {
  call.mockReset().mockResolvedValue(new Response("{}", { status: 401 }));
  global.fetch = call as never;
});

/** The sign-in form's own check, as next-auth calls it. */
const signIn = (options: typeof authOptions) => {
  const form = options.providers.find((p) => p.id === "credentials") as unknown as {
    options: { authorize: (credentials: Record<string, string>) => Promise<unknown> };
  };
  return form.options.authorize({ email: "a@b.c", password: "not a real one" });
};

describe("the calls to identity at sign-in", () => {
  it("names the visitor to identity at each kind of sign-in", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    await signIn(authOptions);
    await signIn(consoleOptions);
    await authOptions.callbacks!.jwt!({
      token: {},
      user: { id: "1", email: "a@b.c", name: "A" },
      account: { provider: "google", providerAccountId: "1", type: "oauth", id_token: "t", access_token: "t" },
    } as never);
    expect(call.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
      "/api/v1/auth/login",
      "/api/v1/auth/login",
      "/api/v1/auth/oauth",
    ]);
    for (const [, init] of call.mock.calls) {
      expect(init.headers["X-Forwarded-For"]).toBe("203.0.113.9");
    }
  });
});
