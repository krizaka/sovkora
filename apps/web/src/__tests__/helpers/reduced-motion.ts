import fs from "node:fs";
import path from "node:path";

/** jsdom has no matchMedia: this one answers « reduce » (or the motion it is given) for the reduced-motion query and « no » for the rest. */
const mockMotion = (reduced: boolean): void => {
  Object.defineProperty(globalThis, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: reduced && query.includes("reduce"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }),
  });
};

export const mockReducedMotion = (): void => mockMotion(true);
export const mockMotionAllowed = (): void => mockMotion(false);

/** The rules of the library's stylesheet (the one the app loads) that hold under `prefers-reduced-motion: reduce`. */
function reducedMotionRules(): CSSStyleRule[] {
  const file = path.join(path.dirname(require.resolve("@krizaka/ui/motion")), "motion.css");
  const style = document.createElement("style");
  style.textContent = fs.readFileSync(file, "utf8");
  document.head.append(style);
  const media = [...(style.sheet?.cssRules ?? [])] as CSSMediaRule[];
  const rules = media
    .filter((rule) => /reduced-motion:\s*reduce/.test(rule.media?.mediaText ?? ""))
    .flatMap((rule) => [...rule.cssRules] as CSSStyleRule[]);
  style.remove();
  return rules;
}

/** The elements of a screen that arrive with the library's motion. */
export const arrivals = (screen: HTMLElement): HTMLElement[] => [
  ...screen.querySelectorAll<HTMLElement>("[data-kz-arrive]"),
];

/** Does the library's stylesheet switch this element's animation off under reduced motion? */
export const restsUnderReducedMotion = (element: Element): boolean =>
  reducedMotionRules().some(
    (rule) =>
      rule.style?.getPropertyValue("animation") === "none" &&
      rule.selectorText.split(", ").some((selector) => !selector.includes(":has") && element.matches(selector)),
  );
