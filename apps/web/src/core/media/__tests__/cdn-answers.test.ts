/**
 * @jest-environment node
 */
import { mediaPaths, mediaUrl } from "@/core/media/cdn";

// Anti-404 guard (krizaka-internal#7455): every media URL the pages build is a file the CDN holds. A file written in
// media.generated.json with no upload behind it fails here, before a visitor meets a broken image. It asks the CDN
// (HEAD only, nothing downloaded), as brand-icons.test.ts does: CI has the network.
const TRIES = 4;
const PARALLEL = 8;
const TIMEOUT_MS = 10_000;
const FIRST_PAUSE_MS = 250;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The status of a HEAD request, retried with backoff and jitter on a network error or a 5xx; 0 when the CDN never answered. */
async function statusOf(url: string): Promise<number> {
  let status = 0;
  for (let attempt = 0; attempt < TRIES; attempt += 1) {
    status = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(TIMEOUT_MS) }).then(
      (res) => res.status,
      () => 0,
    );
    if (status !== 0 && status < 500) {
      return status;
    }
    await pause(FIRST_PAUSE_MS * 2 ** attempt + Math.random() * FIRST_PAUSE_MS);
  }
  return status;
}

/** `<status> <url>` of each URL that does not answer 200, asked `PARALLEL` at a time. */
async function notAnswering(urls: string[]): Promise<string[]> {
  const failures: string[] = [];
  for (let start = 0; start < urls.length; start += PARALLEL) {
    const batch = urls.slice(start, start + PARALLEL);
    const statuses = await Promise.all(batch.map(statusOf));
    batch.forEach((url, i) => {
      if (statuses[i] !== 200) {
        failures.push(`${statuses[i]} ${url}`);
      }
    });
  }
  return failures;
}

describe("the media the pages load are on the CDN (krizaka-internal#7455)", () => {
  it("answers 200 for every recorded media URL", async () => {
    const urls = mediaPaths("sites/").map(mediaUrl);
    expect(urls.length).toBeGreaterThan(0);
    expect(await notAnswering(urls)).toEqual([]);
  }, 300_000);
});
