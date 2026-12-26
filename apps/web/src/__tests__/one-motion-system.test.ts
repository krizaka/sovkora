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
});
