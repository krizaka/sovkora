/** @jest-environment node */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PICTURES, type PictureEntry, sectionPictures } from "@/core/clips/pictures";
import { translations } from "@/core/context/translations";
import { RESULTS, shownResults } from "@/features/landing/utils/home-results";
import models from "@/features/landing/utils/models.generated.json";
import { PACK_RESULTS, resultPicture } from "@/features/landing/utils/pack-results";
import { PUBLIC_PACKS, type PublicPackId } from "@/features/landing/utils/public-packs";

const LOCALES = ["en", "fr"] as const;
const PACKS = join(process.cwd(), "..", "..", "packs");

/** The pack folder each public name comes from: kept here, so no internal folder name ships in the page. */
const FOLDER: Record<PublicPackId, string> = {
  media: readdirSync(PACKS).find((name) => name.endsWith("-media")) ?? "",
  documents: "document-validation",
  french: "bill96-french-first",
  privacy: "privacy-law25",
  prospecting: "outbound-prospection",
  realEstate: "realestate-studio",
  insights: "data-analytics",
  wellbeing: "wellbeing",
  contributor: "code-contributor",
};

/** A name as both sides write it: lower case, a plain apostrophe. */
const plain = (name: string) => name.toLowerCase().replaceAll("\u2019", "'");

/** Every `label:` of a pack's words, the pack's own first. */
function labels(id: PublicPackId, locale: string): string[] {
  return readFileSync(join(PACKS, FOLDER[id], "i18n", `${locale}.yaml`), "utf8")
    .split("\n")
    .flatMap((line) => line.split(/^\s+label:\s*/).slice(1))
    .map((label) =>
      label
        .trim()
        .replaceAll(/^["']|["']$/g, "")
        .toLowerCase(),
    );
}

describe("the showcase of the public home (krizaka-internal#3339)", () => {
  it.each(LOCALES)("each result carries its Studio, what was given and what came back (%s)", (locale) => {
    const { results, studios } = translations[locale].publicHome;
    for (const { id } of RESULTS) {
      const { given, got, kind } = results.items[id];
      expect([studios[id], given, got, kind].every((text) => text.trim().length > 0)).toBe(true);
    }
  });

  it.each(LOCALES)("names no model and no provider in the words of the home and of the packs (%s)", (locale) => {
    const words = (text: string) =>
      ` ${text
        .toLowerCase()
        .split(/[^\p{L}\d.]+/u)
        .join(" ")} `;
    const said = words(JSON.stringify(translations[locale].publicHome));
    const names = models.models.flatMap(({ id, name, vendor }) => [id, name, vendor]);
    expect(names.length).toBeGreaterThan(10);
    expect(names.filter((name) => said.includes(words(name)))).toEqual([]);
  });

  it("leaves out a result whose picture is missing, its input included", () => {
    const every = PICTURES.map(({ id }) => ({ id, src: `${id}.webp` }));
    const ids = (pictures: typeof every) => shownResults(pictures).map((r) => r.id);
    expect(ids(every)).toEqual(["miniature", "image", "video", "shot"]);
    expect(ids(every.filter((p) => p.id !== "riad"))).toEqual(["miniature", "video", "shot"]);
    expect(ids(every.filter((p) => p.id !== "duck-keyframe"))).toEqual(["miniature", "image", "video"]);
    expect(ids([])).toEqual([]);
  });

  it("shows only pictures that are allowed and whose every file is published", () => {
    const entry: PictureEntry = { ...PICTURES[0], uses: [{ page: "home", role: "hero" }] };
    const { location } = entry;
    expect(sectionPictures("home", "hero", [entry])).toHaveLength(1);
    expect(sectionPictures("home", "hero", [{ ...entry, location: `${location}-nowhere` }])).toEqual([]);
    expect(sectionPictures("home", "hero", [{ ...entry, blocked: "not ours" }])).toEqual([]);
    expect(sectionPictures("home", "hero", [{ ...entry, origin: "generated", founderYes: undefined }])).toEqual([]);
  });

  it("has three real results on the first screen today, each published", () => {
    expect(sectionPictures("home", "hero").map((p) => p.id)).toEqual(["cable-car", "mini-ironing", "still-table"]);
  });

  it.each(LOCALES)("says of both apps that they are not distributed yet, in the same words (%s)", (locale) => {
    const { phone, mac } = translations[locale].publicHome.everywhere;
    expect(mac.note).toBe(
      { en: "Test build, not distributed yet.", fr: "Version d’essai, pas encore distribuée." }[locale],
    );
    expect(phone.note.endsWith(` ${mac.note}`)).toBe(true);
  });

  it.each(LOCALES)("says that Verikora is being built on Sovkora, never that it runs on it today (%s)", (locale) => {
    const [line] = translations[locale].publicHome.atWork.lines.filter((l) => l.includes("Verikora"));
    expect(line).toMatch({ en: /is being built on Sovkora/, fr: /se construit sur Sovkora/ }[locale]);
  });

  it("has every result of the showcase today, each published", () => {
    expect(shownResults().map((r) => r.id)).toEqual(["miniature", "image", "video", "shot"]);
  });

  it("shows no lamp: the image result is the riad (krizaka-internal#8544)", () => {
    const { output } = shownResults().find((r) => r.id === "image") ?? {};
    expect(output?.src).toContain("compare/moroccan-riad--");
    expect(translations.en.publicHome.results.items.image.given).toContain("A Moroccan riad courtyard");
    // The phone's capture has the same lamp as its result.
    expect(PICTURES.filter(({ id, location }) => /lamp|studio-result/.test(`${id} ${location}`))).toEqual([]);
  });
});

describe("the recorded results of the packs (krizaka-internal#8544)", () => {
  const { runs } = JSON.parse(
    readFileSync(join(process.cwd(), "..", "..", "docs", "measurements", "runs.json"), "utf8"),
  ) as { runs: { runId: string; outcome: string; seconds: number; model: string }[] };

  it.each(PACK_RESULTS)("the result of « $pack » is published, and its facts are those of its run", (result) => {
    expect(resultPicture(result)).toBeDefined();
    const run = runs.find(({ runId }) => runId === result.runId);
    expect(run).toMatchObject({ outcome: "succeeded", seconds: result.seconds });
    expect(run?.model.replaceAll("-", " ")).toContain(result.model.toLowerCase().replaceAll("-", " "));
  });

  it("the export publishes a page for each, and no other", () => {
    const routes = readFileSync(join(process.cwd(), "scripts", "public-routes.mjs"), "utf8");
    const [, listed] = /PUBLIC_PACK_RESULTS = (\[[^\]]*\])/.exec(routes) ?? [];
    expect(JSON.parse(listed)).toEqual(PACK_RESULTS.map(({ pack }) => pack));
  });
});

describe("the packs of the public site (krizaka-internal#3339)", () => {
  it.each(LOCALES)(
    "are packs of the catalogue under their own names, shortened or not, with their own Studios (%s)",
    (locale) => {
      const { items } = translations[locale].publicHome.packs;
      const unknown = PUBLIC_PACKS.flatMap(({ id }) => {
        const [pack, ...rest] = labels(id, locale);
        const named = pack.includes(plain(items[id].name)) ? [] : [`${items[id].name} (catalogue: ${pack})`];
        const studios = items[id].studios
          .map((s) => s.name)
          .filter((name) => !rest.some((label) => label.includes(plain(name))));
        return [...named, ...studios.map((name) => `${id}: ${name}`)];
      });
      expect(unknown).toEqual([]);
    },
  );
});

describe("the words of the public home", () => {
  it.each(LOCALES)("carry no price, address, command or link to the code, nor the retired name (%s)", (locale) => {
    const said = JSON.stringify(translations[locale].publicHome);
    const retired = ["ora", "zaka"].join("");
    expect(said).not.toMatch(
      new RegExp(String.raw`[$€@]|https?:|github|\bnpx\b|\bpnpm\b|docker|${retired}|\{brand\}`, "i"),
    );
  });
});
