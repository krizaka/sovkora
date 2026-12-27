/**
 * The colour rule of the two crawls (ui-crawl.mjs, console-crawl.mjs): an inline colour must hold both themes, through a
 * token (`var(--kz-*)`) or through `light-dark(#…, #…)`, as the library draws the product mark (krizaka-internal#8535).
 */

/** Does this inline style write a colour for one theme only? */
export function isHardColoured(style) {
  const rest = style
    .split(";")
    .filter((declaration) => !declaration.includes("light-dark("))
    .join(";");
  return /#[0-9a-f]{3,8}\b|rgba?\(/i.test(rest) && !rest.includes("var(");
}

/** How many elements of the page (a Playwright page) carry a hard-coded colour in their inline style. */
export async function hardColours(page) {
  const styles = await page.$$eval("[style]", (elements) => elements.map((el) => el.getAttribute("style") ?? ""));
  return styles.filter(isHardColoured).length;
}
