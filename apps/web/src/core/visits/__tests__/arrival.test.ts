import { ARRIVALS_URL, arrivalOf, signalArrival } from "@/core/visits/arrival";

const OPENING = { host: "www.sovkora.com", search: "", referrer: "", navigation: "navigate" };

describe("arrivalOf", () => {
  it("keeps the link's tag and the previous site, never its page", () => {
    expect(
      arrivalOf({
        ...OPENING,
        search: "?utm_source=linkedin&utm_campaign=x",
        referrer: "https://www.linkedin.com/feed/?id=7",
      }),
    ).toBe('{"referrer":"https://www.linkedin.com","source":"linkedin"}');
  });

  it("reads the application a link was opened from", () => {
    expect(arrivalOf({ ...OPENING, referrer: "android-app://com.linkedin.android/" })).toBe(
      '{"referrer":"android-app://com.linkedin.android","source":""}',
    );
  });

  it("counts an arrival with neither", () => {
    expect(arrivalOf(OPENING)).toBe('{"referrer":"","source":""}');
  });

  it.each([
    ["a page of ours before", { referrer: "https://www.sovkora.com/fr/" }],
    ["a reload", { navigation: "reload" }],
    ["the back button", { navigation: "back_forward" }],
    ["another address than the public site", { host: "localhost:3000" }],
  ])("sends nothing for %s", (_name, change) => {
    expect(arrivalOf({ ...OPENING, ...change })).toBeNull();
  });
});

describe("signalArrival", () => {
  it("never breaks a page whose browser has no beacon", () => {
    expect(() => signalArrival()).not.toThrow();
  });
});

it("goes to the counter over https", () => {
  expect(ARRIVALS_URL).toMatch(/^https:\/\/krizaka-visits\./);
});
