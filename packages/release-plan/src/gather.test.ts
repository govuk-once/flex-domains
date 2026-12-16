import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { gatherBundles } from "./gather.ts";

let root = "";
let out = "";

function write(file: string, content = ""): void {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "release-plan-gather-"));
  out = path.join(root, "out");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("gatherBundles", () => {
  it("copies each domain's bundle and version, laid out as in the checkout", () => {
    write("domains/udp/package.json");
    write("domains/udp/dist/bundle.zip", "the bundle");
    write("domains/udp/dist/version", "1.3.0");
    write("domains/udp/dist/openapi.json", "{}");

    expect(gatherBundles(root, out)).toEqual(["udp"]);
    expect(
      readFileSync(path.join(out, "domains/udp/dist/bundle.zip"), "utf8"),
    ).toBe("the bundle");
    expect(
      readFileSync(path.join(out, "domains/udp/dist/version"), "utf8"),
    ).toBe("1.3.0");
    expect(existsSync(path.join(out, "domains/udp/dist/openapi.json"))).toBe(
      false,
    );
  });

  it("names the domains in order, one that built nothing included", () => {
    write("domains/uns/package.json");
    write("domains/dwp/package.json");

    expect(gatherBundles(root, out)).toEqual(["dwp", "uns"]);
    expect(existsSync(path.join(out, "domains/dwp/dist/bundle.zip"))).toBe(
      false,
    );
  });

  it("passes over what is not a domain", () => {
    write("domains/.gitkeep");
    write("domains/notes/README.md");

    expect(gatherBundles(root, out)).toEqual([]);
  });

  it("names none in a checkout with no domains directory", () => {
    expect(gatherBundles(root, out)).toEqual([]);
  });

  it("refuses a domain the platform would not take the name of, and copies nothing of it", () => {
    write("domains/Not_A_Name/package.json");
    write("domains/Not_A_Name/dist/bundle.zip");

    expect(() => gatherBundles(root, out)).toThrow(/not named as the platform/);
    expect(existsSync(path.join(out, "domains/Not_A_Name"))).toBe(false);
  });
});
