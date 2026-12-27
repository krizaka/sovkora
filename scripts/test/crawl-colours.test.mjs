// node --test scripts/test — the crawls of the web app and of the console count a hard-coded colour the same way (krizaka-internal#8535).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { hardColours, isHardColoured } from "../../apps/web/e2e/support/crawl-colours.mjs";

test("a colour that holds both themes is not hard-coded", () => {
  assert.equal(isHardColoured("fill:light-dark(#c2410c, #fb923c)"), false);
  assert.equal(isHardColoured("fill: light-dark(rgb(194, 65, 12), rgb(251, 146, 60)); width: 24px"), false);
  assert.equal(isHardColoured("color:var(--kz-accent, #c2410c)"), false);
  assert.equal(isHardColoured("width: 24px"), false);
  assert.equal(isHardColoured("color:#c2410c"), true);
});

test("a colour of one theme is hard-coded, even beside one that holds both", () => {
  assert.equal(isHardColoured("background: rgba(0, 0, 0, 0.4)"), true);
  assert.equal(isHardColoured("fill:light-dark(#c2410c, #fb923c);color:#c2410c"), true);
});

test("hardColours counts the elements of the page that carry one", async () => {
  const styles = ["fill:light-dark(#c2410c, #fb923c)", "color:#c2410c", "width: 24px", "border-color:#fff"];
  const page = { $$eval: async (selector, read) => read(styles.map((style) => ({ selector, getAttribute: () => style }))) };
  assert.equal(await hardColours(page), 2);
});

test("the two crawls use this rule and keep none of their own", () => {
  for (const crawl of ["ui-crawl.mjs", "console-crawl.mjs"]) {
    const source = readFileSync(new URL(`../../apps/web/e2e/${crawl}`, import.meta.url), "utf8");
    assert.match(source, /import \{ hardColours \} from "\.\/support\/crawl-colours\.mjs"/, crawl);
    assert.match(source, /await hardColours\(/, crawl);
    assert.doesNotMatch(source, /rgba\?|hardColors: true/, `${crawl} has a colour rule of its own`);
  }
});
