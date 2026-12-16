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

import { MARKER } from "./render.ts";
import { ANSWERS, BUNDLES, main, run } from "./run.ts";

const COMMIT = "c296d0f7b14f452c8c8f7a6bc6a24fcc8227ff0c";
const REPORT = ["report", "--environment", "development", "--commit", COMMIT];

let root = "";

function write(file: string, content = ""): void {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
}

/** A domain in the checkout, and what the platform answered for it, if it did. */
function domain(name: string, answer?: Record<string, string>): void {
  write(`domains/${name}/package.json`, JSON.stringify({ version: "0.1.0" }));

  if (answer !== undefined) {
    write(path.join(ANSWERS, `${name}.json`), JSON.stringify(answer));
  }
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

describe("report", () => {
  it("prints the plan for the checkout's domains, and writes nothing outside a job", () => {
    domain("udp", {
      outcome: "release",
      version: "1.3.0",
      "live-version": "1.2.3",
    });

    const { io, files, printed } = runWith(REPORT);
    run(io);

    expect(printed()).toContain("| `udp` | 1.3.0 | 1.2.3 | ✅ Released |");
    expect(printed()).toContain(`Planned for commit ${COMMIT}.`);
    expect(files.size).toBe(0);
  });

  it("shows a domain that is held back, and one with no answer", () => {
    domain("dwp", { outcome: "held", version: "0.2.0" });
    domain("new");

    const { io, printed } = runWith(REPORT);
    run(io);

    expect(printed()).toContain("| `dwp` | 0.2.0 | none | ⏸️ Not released");
    expect(printed()).toContain("| `new` | 0.1.0 | none | ⚠️");
  });

  it("writes the plan to the job's summary", () => {
    domain("udp", { outcome: "live", version: "1.0.0" });

    const { io, files } = runWith(REPORT, { GITHUB_STEP_SUMMARY: "summary" });
    run(io);

    expect(files.get("summary")).toContain(MARKER);
  });

  it("gives the job the comment whole, between a delimiter it does not hold", () => {
    domain("udp", { outcome: "held", version: "1.0.0" });

    const { io, files, printed } = runWith(REPORT, { GITHUB_OUTPUT: "output" });
    run(io);

    const lines = (files.get("output") ?? "").split("\n");
    const delimiter = /^comment<<(.+)$/.exec(lines[1] ?? "")?.[1] ?? "";

    expect(lines[0]).toBe("changes=true");
    expect(delimiter).toMatch(/^comment-[0-9a-f-]{36}$/);
    expect(printed()).not.toContain(delimiter);
    expect(lines.slice(2, lines.indexOf(delimiter, 2)).join("\n")).toBe(
      printed(),
    );
    expect(lines.slice(-2)).toEqual([delimiter, ""]);
  });

  it("fails on a version the platform would refuse, once the job has the comment", () => {
    domain("udp", {
      outcome: "superseded",
      version: "1.0.0",
      "live-version": "1.1.0",
    });

    const { io, files } = runWith(REPORT, { GITHUB_OUTPUT: "output" });

    expect(() => {
      run(io);
    }).toThrow(/a domain the platform would refuse/);
    expect(files.get("output")).toContain("❌ Refused");
  });

  it("says nothing changes when every domain is live", () => {
    domain("udp", { outcome: "live", version: "1.0.0" });

    const { io, files } = runWith(REPORT, { GITHUB_OUTPUT: "output" });
    run(io);

    expect(files.get("output")).toContain("changes=false\n");
  });

  it("says nothing changes in a repository with no domains", () => {
    const { io, files, printed } = runWith(REPORT, { GITHUB_OUTPUT: "output" });
    run(io);

    expect(printed()).toContain("There are no domains");
    expect(files.get("output")).toContain("changes=false\n");
  });

  it.each([
    ["no environment is named", ["--commit", COMMIT]],
    ["no commit is named", ["--environment", "d"]],
    [
      "the commit is not its full name",
      ["--environment", "d", "--commit", "main"],
    ],
  ])("refuses to run when %s", (_, args) => {
    expect(() => {
      run(runWith(["report", ...args]).io);
    }).toThrow(/Usage: release-plan/);
  });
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
