/** @jest-environment node */
import fs from "node:fs";
import path from "node:path";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

// One motion system, the library's: a second one brings its own durations and replays what the reader already saw (krizaka-internal#8355).
describe("one motion system", () => {
  it("the web app does not depend on framer-motion, nor on its successor", () => {
    const { dependencies, devDependencies } = JSON.parse(read("package.json"));
    const names = Object.keys({ ...dependencies, ...devDependencies });
    expect(names).toContain("@krizaka/ui");
    expect(names.filter((name) => ["framer-motion", "motion"].includes(name))).toEqual([]);
    expect(read("pnpm-lock.yaml")).not.toMatch(/framer-motion@/);
  });

  it("a scroll glides only after asking for reduced motion: no smooth class, no smooth scroll written on the spot", () => {
    const sources = fs
      .readdirSync(path.join(process.cwd(), "src"), { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(tsx?|css)$/.test(file) && !file.includes("__tests__"));
    expect(sources).toContain(path.join("features", "chat-session", "hooks", "useScrollFab.ts"));
    const unguarded = sources.filter((file) =>
      /scroll-smooth|scroll-behavior:\s*smooth|behavior:\s*["']smooth/.test(read(path.join("src", file))),
    );
    expect(unguarded).toEqual([]);
  });
});
