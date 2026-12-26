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
