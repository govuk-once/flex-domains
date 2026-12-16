import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { BUNDLES, main, run } from "./run.ts";

let root = "";

function write(file: string, content = ""): void {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
}

/** A domain in the checkout. */
function domain(name: string): void {
  write(`domains/${name}/package.json`, JSON.stringify({ version: "0.1.0" }));
}

function runWith(args: readonly string[], env: Record<string, string> = {}) {
  const printed: string[] = [];
  const files = new Map<string, string>();
  const io = {
    args,
    cwd: root,
    env,
    print: (text: string) => printed.push(text),
    appendFile: (file: string, text: string) => {
      files.set(file, (files.get(file) ?? "") + text);
    },
  };

  return { io, files, printed: () => printed.join("\n") };
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "release-plan-run-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("gather", () => {
  it("copies the bundles, and gives the job the domains' names as a JSON array", () => {
    domain("uns");
    domain("udp");
    write("domains/udp/dist/bundle.zip", "the bundle");

    const { io, files, printed } = runWith(["gather"], {
      GITHUB_OUTPUT: "output",
    });
    run(io);

    expect(files.get("output")).toBe('domains=["udp","uns"]\n');
    expect(printed()).toContain('["udp","uns"]');
    expect(
      existsSync(path.join(root, BUNDLES, "domains/udp/dist/bundle.zip")),
    ).toBe(true);
  });

  it("names none in a repository with no domains, and writes nothing outside a job", () => {
    const { io, files, printed } = runWith(["gather"]);
    run(io);

    expect(printed()).toContain("[]");
    expect(files.size).toBe(0);
  });

  it("takes no arguments", () => {
    expect(() => {
      run(runWith(["gather", "--out", "elsewhere"]).io);
    }).toThrow(/Usage: release-plan/);
  });
});

describe("main", () => {
  it("exits with nothing wrong after a command that ran", () => {
    expect(main(runWith(["gather"]).io)).toBe(0);
  });

  it.each([[[]], [["publish"]]])(
    "says how to run it, as an error, for the command %j",
    (args) => {
      const { io, printed } = runWith(args);

      expect(main(io)).toBe(1);
      expect(printed()).toMatch(/^::error::Usage: release-plan gather/);
    },
  );

  it("says what stopped a command, as an error", () => {
    domain("Not_A_Name");

    const { io, printed } = runWith(["gather"]);

    expect(main(io)).toBe(1);
    expect(printed()).toMatch(/^::error::A directory under domains\/ is not/);
  });
});
