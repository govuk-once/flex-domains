import { describe, expect, it } from "vitest";

import type { Outcome, Plan, Row } from "./plan.ts";
import { FOLD_OVER, MARKER, renderPlan } from "./render.ts";

const COMMIT = "c296d0f7b14f452c8c8f7a6bc6a24fcc8227ff0c";
const SHA256 = "5674f39c".repeat(8);

function row(
  domain: string,
  version: string,
  live: string,
  outcome: Outcome,
  bundle?: string,
): Row {
  return { domain, version, live, outcome, bundle };
}

const rows: Row[] = [
  row("dwp", "1.4.0", "1.4.0", "held", SHA256),
  row("new", "0.1.0", "none", "unplanned"),
  row("udp", "1.3.0", "1.2.3", "released", SHA256),
  row("uns", "2.0.1", "2.0.1", "live"),
];

function render(given: readonly Row[], ok = true): string {
  const plan: Plan = {
    ok,
    changes: given.some(({ outcome }) => outcome !== "live"),
    rows: given,
  };

  return renderPlan(plan, "development", COMMIT);
}

describe("renderPlan", () => {
  it("starts with the marker a later run finds the comment by", () => {
    expect(render(rows).split("\n")[0]).toBe(MARKER);
  });

  it("counts what the merge does, for the environment the plan is for", () => {
    expect(render(rows)).toContain(
      "On merge, in `development`: ✅ 1 released · ⏸️ 1 not released · ⚠️ 1 with no plan · ➖ 1 unchanged",
    );
  });

  it("has a row for each domain the merge changes", () => {
    expect(render(rows)).toContain(
      [
        "| Domain | Version | Live | On merge |",
        "|---|---|---|---|",
        "| `dwp` | 1.4.0 | 1.4.0 | ⏸️ Not released: this version is already released with other code |",
        "| `new` | 0.1.0 | none | ⚠️ The platform gave no plan |",
        "| `udp` | 1.3.0 | 1.2.3 | ✅ Released |",
        "",
      ].join("\n"),
    );
  });

  it("folds away the domains with nothing to release", () => {
    expect(render(rows)).toContain(
      [
        "<details>",
        "<summary>1 domain with nothing to release</summary>",
        "",
        "| Domain | Live |",
        "|---|---|",
        "| `uns` | 2.0.1 |",
        "",
        "</details>",
      ].join("\n"),
    );
  });

  it("folds away the hash of each bundle the platform was asked about", () => {
    expect(render(rows)).toContain(
      [
        "<summary>The bundles the platform was asked about</summary>",
        "",
        "| Domain | Version | Bundle SHA-256 |",
        "|---|---|---|",
        `| \`dwp\` | 1.4.0 | \`${SHA256}\` |`,
        `| \`udp\` | 1.3.0 | \`${SHA256}\` |`,
        "",
        "</details>",
      ].join("\n"),
    );
  });

  it("ends with the commit the plan is for", () => {
    expect(render(rows).split("\n").at(-1)).toBe(
      `Planned for commit ${COMMIT}.`,
    );
  });

  it("shows the domains the merge changes unfolded, up to a number of them", () => {
    const comment = render(
      Array.from({ length: FOLD_OVER }, (_, index) =>
        row(`d${String(index)}`, "1.0.1", "1.0.0", "released"),
      ),
    );

    expect(comment).not.toContain("<details>");
  });

  it("folds away the domains the merge changes when there are more", () => {
    const comment = render(
      Array.from({ length: FOLD_OVER + 1 }, (_, index) =>
        row(`d${String(index)}`, "1.0.1", "1.0.0", "released"),
      ),
    );

    expect(comment).toContain(
      [
        `On merge, in \`development\`: ✅ ${String(FOLD_OVER + 1)} released`,
        "",
        "A domain is released when the `version` in its `package.json` is later than the one that is live.",
        "",
        "<details>",
        `<summary>${String(FOLD_OVER + 1)} domains this changes</summary>`,
        "",
        "| Domain | Version | Live | On merge |",
      ].join("\n"),
    );
  });

  it("says how to release what is held back", () => {
    expect(render(rows)).toContain("Raise the domain's `version`");
  });

  it("adds no note or section for what no row has", () => {
    const comment = render(
      rows.slice(2, 3).map((each) => ({ ...each, bundle: undefined })),
    );

    expect(comment).not.toContain("Raise the");
    expect(comment).not.toContain("gave no plan");
    expect(comment).not.toContain("❌");
    expect(comment).not.toContain("<details>");
  });

  it("has no table of changes when the merge changes nothing", () => {
    const comment = render(rows.slice(3));

    expect(comment).toContain("On merge, in `development`: ➖ 1 unchanged");
    expect(comment).not.toContain("On merge |");
    expect(comment).toContain("| `uns` | 2.0.1 |");
  });

  it("asks for a version the platform would refuse to be raised", () => {
    const comment = render([row("udp", "1.2.2", "1.2.3", "superseded")], false);

    expect(comment).toContain("❌ 1 refused");
    expect(comment).toContain(
      "| `udp` | 1.2.2 | 1.2.3 | ❌ Refused: a later version is live |",
    );
    expect(comment).toContain(
      "Raise each ❌ domain's `version` past the one that is live before merging.",
    );
  });

  it("says why a domain may have no plan", () => {
    const comment = render([row("new", "0.1.0", "none", "unplanned")]);

    expect(comment).toContain("⚠️ 1 with no plan");
    expect(comment).toContain(
      "| `new` | 0.1.0 | none | ⚠️ The platform gave no plan |",
    );
    expect(comment).toContain("once its config names this repository");
  });

  it("says there is nothing to release in a repository with no domains", () => {
    const comment = render([]);

    expect(comment).toContain("There are no domains");
    expect(comment).not.toContain("| Domain |");
  });
});
