/** @jest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const workflow = readFileSync(join(__dirname, "../../../../.github/workflows/web-live.yml"), "utf8");

describe("web-live.yml", () => {
  it("reads the pages on dev and expects the public origin", () => {
    const step = workflow.split("\n").find((l) => l.includes("check-seo-family.mjs"));
    expect(step).toContain("--base https://dev.sovkora.com");
    expect(step).toContain("--host https://www.sovkora.com");
  });
});
