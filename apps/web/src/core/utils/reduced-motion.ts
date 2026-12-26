/** Does the reader ask for less motion? Read when something is about to move, never at render. */
export const prefersReducedMotion = (): boolean => globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
