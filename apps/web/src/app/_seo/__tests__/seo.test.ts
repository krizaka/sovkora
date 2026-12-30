import { SITE_TITLE, SITE_TITLE_FR, SITE_DESCRIPTION, SITE_DESCRIPTION_FR } from "@/app/_seo/seo";
import * as seo from "@/app/_seo/seo";
import fs from "node:fs";
import path from "node:path";

describe("seo", () => {
  it("the title says nothing of self-hosting", () => {
    for (const text of [SITE_TITLE, SITE_TITLE_FR, SITE_DESCRIPTION, SITE_DESCRIPTION_FR]) {
      expect(text).not.toMatch(/self-?host|auto-?h[ée]berg/i);
    }
    const og = fs.readFileSync(path.join(process.cwd(), "src", "app", "opengraph-image.tsx"), "utf8");
    expect(og).not.toMatch(/self-?host|auto-?h[ée]berg/i);
    expect(seo).not.toHaveProperty("REPO_URL");
    expect(seo).not.toHaveProperty("LICENSE_URL");
  });
});
