/**
 * @jest-environment node
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { cdnUrl, mediaPaths, mediaUrl } from "@/core/media/cdn";

// Anti-404 guard (krizaka-internal#7455): every media URL the pages build is a file the CDN holds, and, until the contract
// step, every old copy too (expand, then contract). A file written in media.generated.json with no upload behind it fails
// here, before a visitor meets a broken image. It asks the CDN (HEAD only, nothing downloaded), as brand-icons.test.ts
// does: CI has the network.
const TRIES = 4;
const PARALLEL = 8;
const TIMEOUT_MS = 10_000;
const FIRST_PAUSE_MS = 250;
const NETWORK_MS = 300_000;

type Head = (url: string) => Promise<number>;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The status of a HEAD request, retried with backoff and jitter on a network error or a 5xx; 0 when the CDN never answered. */
const headOnCdn: Head = async (url) => {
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
};

/** `<status> <url>` of each URL that does not answer 200, asked `PARALLEL` at a time. */
async function notAnswering(urls: string[], head: Head): Promise<string[]> {
  const failures: string[] = [];
  for (let start = 0; start < urls.length; start += PARALLEL) {
    const batch = urls.slice(start, start + PARALLEL);
    const statuses = await Promise.all(batch.map(head));
    batch.forEach((url, i) => {
      if (statuses[i] !== 200) {
        failures.push(`${statuses[i]} ${url}`);
      }
    });
  }
  return failures;
}

const MovedMedia = z.object({ files: z.record(z.string(), z.string()) });

/** The old copies as main recorded them before the move: a frozen record, never inferred from the new names. */
const movedFiles = (): Record<string, string> =>
  MovedMedia.parse(JSON.parse(readFileSync(path.join(process.cwd(), "scripts/moved-media.json"), "utf8"))).files;

// The CDN is asked a few hundred times, PARALLEL at a time, each request bounded by TIMEOUT_MS.
jest.setTimeout(NETWORK_MS);

describe("the media the pages load are on the CDN (krizaka-internal#7455)", () => {
  it("lists every URL that does not answer 200, a network failure as 0", async () => {
    const answers: Record<string, number> = { a: 200, b: 404 };
    const head: Head = async (url) => answers[url] ?? 0;
    expect(await notAnswering(["a", "b", "c"], head)).toEqual(["404 b", "0 c"]);
  });

  it("answers 200 for every recorded media URL", async () => {
    const urls = mediaPaths("sites/").map(mediaUrl);
    expect(urls.length).toBeGreaterThan(0);
    expect(await notAnswering(urls, headOnCdn)).toEqual([]);
  });

  it("still answers 200 for every old copy (expand, then contract)", async () => {
    const urls = Object.entries(movedFiles()).map(([file, hash]) => cdnUrl(file, hash));
    expect(urls.length).toBeGreaterThan(0);
    expect(await notAnswering(urls, headOnCdn)).toEqual([]);
  });
});
