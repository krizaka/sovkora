/**
 * What every BFF proxy test checks the same way (src/core/server/bff-boundary.ts): the segments a proxy must refuse,
 * and the answer to an upstream failure, which carries a log id and never the internal message.
 */

/** Router-decoded catch-all segments that would climb out of the proxy's base, or hide a second decoding. */
export const UNSAFE_SEGMENTS: string[][] = [
  [".."],
  ["jobs", "..", "..", "admin"],
  ["."],
  ["a/b"],
  ["a\\b"],
  ["%2e%2e"],
  ["%2E%2e", "x"],
  ["a%2fb"],
  ["a%5Cb"],
  ["a\u0000b"],
  [""],
];

/** An upstream failure whose message holds an internal address. */
export const INTERNAL_ADDRESS = "10.1.2.3";
export const internalFailure = () => new Error(`connect ECONNREFUSED ${INTERNAL_ADDRESS}:8088`);

/** Makes every `fetch` fail with {@link internalFailure}. */
export function upstreamDown(): void {
  global.fetch = jest.fn().mockRejectedValue(internalFailure()) as never;
}

/** Calls the proxy with the log silenced: the answer's status, and a body with a log id and the generic error only. */
export async function expectHiddenFailure(call: () => Promise<Response>, status = 500): Promise<void> {
  const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
  const res = await call();
  const text = await res.text();
  log.mockRestore();
  expect(res.status).toBe(status);
  expect(text).not.toContain(INTERNAL_ADDRESS);
  expect(JSON.parse(text)).toEqual({ error: "Upstream request failed", id: expect.stringMatching(/^[0-9a-f-]{36}$/) });
}
