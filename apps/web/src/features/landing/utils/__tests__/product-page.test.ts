import { homePageData } from "@/features/landing/utils/product-page";

const LINKS = { docs: "/en/docs", features: "#what" };

describe("homePageData scenes", () => {
  it.each(["en", "fr"] as const)("draws every scene without a frame in %s (the recording already shows the phone)", (locale) => {
    for (const look of ["light", "dark"] as const) {
      const { items } = homePageData(locale, look, LINKS).scenes;
      expect(items.length).toBeGreaterThan(0);
      expect(items.map((scene) => scene.device)).toEqual(items.map(() => "none"));
    }
  });
});
