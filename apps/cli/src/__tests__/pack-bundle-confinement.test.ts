/**
 * @file pack-bundle-confinement.test.ts
 * @description Every file a manifest names is read from inside the bundle folder, symlinks included:
 * a `..`, an absolute path or a link out of the bundle would otherwise send a foreign file's JSON
 * to the platform.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { BundleError, loadBundle } from "../services/pack.bundle";

const SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  required: ["apiVersion", "key", "version", "studios"],
};

// The one source of the value: the platform's own schema, which this CLI validates against.
const API_VERSION = (
  JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../../packs/pack.schema.json"), "utf-8")) as {
    properties: { apiVersion: { const: string } };
  }
).properties.apiVersion.const;

const BLUEPRINT = JSON.stringify({
  version: "1.0.0",
  definition: { steps: [] },
  inputSchema: { type: "object" },
});

let workspace: string;
let cwd: jest.SpyInstance;
let outside: string;

beforeAll(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "confinement-workspace-"));
  const files: Record<string, string> = {
    "modules.json": "{}",
    [path.join("packs", "pack.schema.json")]: JSON.stringify(SCHEMA),
  };
  fs.mkdirSync(path.join(workspace, "packs"));
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(workspace, name), content, "utf-8");
  }
  cwd = jest.spyOn(process, "cwd").mockReturnValue(workspace);
  outside = fs.mkdtempSync(path.join(os.tmpdir(), "confinement-outside-"));
  fs.writeFileSync(path.join(outside, "secret.json"), BLUEPRINT, "utf-8");
});

afterAll(() => {
  cwd.mockRestore();
  fs.rmSync(workspace, { recursive: true, force: true });
  fs.rmSync(outside, { recursive: true, force: true });
});

function bundleDir(blueprint: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "confinement-pack-"));
  fs.mkdirSync(path.join(dir, "studios"), { recursive: true });
  fs.writeFileSync(path.join(dir, "studios", "blueprint.json"), BLUEPRINT, "utf-8");
  fs.writeFileSync(
    path.join(dir, "pack.yaml"),
    `apiVersion: ${API_VERSION}
key: pack-one
version: 1.0.0
studios:
  - key: studio-one
    profession: media
    iconKey: image
    pricing: INCLUDED
    entitlementKey: studio.studio-one
    blueprint: ${JSON.stringify(blueprint)}
`,
    "utf-8",
  );
  return dir;
}

describe("pack.bundle — confinement to the bundle folder", () => {
  it("still reads a blueprint inside the bundle", () => {
    expect(loadBundle(bundleDir("studios/blueprint.json")).problems).toEqual([]);
  });

  it("refuses a relative path that climbs out of the bundle", () => {
    const dir = bundleDir("studios/blueprint.json");
    const climbing = path.relative(dir, path.join(outside, "secret.json"));
    const manifest = path.join(dir, "pack.yaml");
    fs.writeFileSync(
      manifest,
      fs.readFileSync(manifest, "utf-8").replace(/blueprint: .*/, `blueprint: ${JSON.stringify(climbing)}`),
    );

    expect(() => loadBundle(dir)).toThrow(BundleError);
  });

  it("refuses an absolute path", () => {
    expect(() => loadBundle(bundleDir(path.join(outside, "secret.json")))).toThrow(BundleError);
  });

  it("refuses a symlink inside the bundle that points outside", () => {
    const dir = bundleDir("studios/blueprint.json");
    fs.rmSync(path.join(dir, "studios", "blueprint.json"));
    fs.symlinkSync(path.join(outside, "secret.json"), path.join(dir, "studios", "blueprint.json"));

    expect(() => loadBundle(dir)).toThrow(BundleError);
  });

  it("refuses an i18n file that is a symlink pointing outside", () => {
    const dir = bundleDir("studios/blueprint.json");
    fs.mkdirSync(path.join(dir, "i18n"));
    fs.writeFileSync(path.join(outside, "fr.yaml"), "a: b\n", "utf-8");
    fs.symlinkSync(path.join(outside, "fr.yaml"), path.join(dir, "i18n", "fr.yaml"));

    expect(() => loadBundle(dir)).toThrow(BundleError);
  });
});
