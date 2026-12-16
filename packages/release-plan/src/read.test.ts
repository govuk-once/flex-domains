import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readPlans } from "./read.ts";

let root = "";

function write(file: string, content: string): void {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "release-plan-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("readPlans", () => {
  it("reads each domain's answer", () => {
    write(
      "udp.json",
      JSON.stringify({
        outcome: "release",
        version: "1.3.0",
        "live-version": "1.2.3",
        sha256: "5674f39c",
      }),
    );

    expect(readPlans(root, ["udp"], root)).toEqual(
      new Map([
        [
          "udp",
          {
            outcome: "release",
            version: "1.3.0",
            liveVersion: "1.2.3",
            sha256: "5674f39c",
          },
        ],
      ]),
    );
  });

  it.each(["release", "live", "held", "superseded"])(
    "takes the outcome %s",
    (outcome) => {
      write("udp.json", JSON.stringify({ outcome }));

      expect(readPlans(root, ["udp"], root).get("udp")?.outcome).toBe(outcome);
    },
  );

  it("reads an output that was never set as nothing", () => {
    write(
      "udp.json",
      JSON.stringify({ outcome: "", version: "0.1.0", "live-version": "" }),
    );

    expect(readPlans(root, ["udp"], root).get("udp")).toEqual({
      outcome: undefined,
      version: "0.1.0",
      liveVersion: undefined,
      sha256: undefined,
    });
  });

  it.each([
    ["an outcome the platform does not give", '{"outcome":"released"}'],
    ["an outcome that is not a string", '{"outcome":1}'],
    ["a file that is not an object", "null"],
    ["a file that is not JSON", "{"],
  ])("has no outcome for %s", (_, content) => {
    write("udp.json", content);

    expect(readPlans(root, ["udp"], root).get("udp")?.outcome).toBeUndefined();
  });

  it("shows the version in package.json for a plan that gave none", () => {
    write("udp.json", "{}");
    write("domains/udp/package.json", JSON.stringify({ version: "0.1.0" }));

    expect(readPlans(root, ["udp"], root).get("udp")).toEqual({
      outcome: undefined,
      version: "0.1.0",
      liveVersion: undefined,
      sha256: undefined,
    });
  });

  it("has no answer for a domain with no file", () => {
    expect(readPlans(root, ["udp"], root).get("udp")).toEqual({
      outcome: undefined,
      version: undefined,
      liveVersion: undefined,
      sha256: undefined,
    });
  });

  it("reads no file for a name the platform would not take", () => {
    write("secret.json", JSON.stringify({ outcome: "release" }));

    const plans = readPlans(
      path.join(root, "plans"),
      ["../secret", "UDP"],
      root,
    );

    expect(plans.size).toBe(0);
  });
});
