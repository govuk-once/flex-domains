// The plan as the pull request's comment and the job's summary show it.

import type { Outcome, Plan, Row } from "./plan.ts";

/** Marks the comment as this check's, on its first line, so a later run finds it and updates it. */
export const MARKER = "<!-- flex-release-plan -->";

/** A table of more rows than this is folded away, under a line that says what it holds. */
export const FOLD_OVER = 10;

const ON_MERGE: Record<Outcome, string> = {
  released: "✅ Released",
  live: "➖ Nothing to release",
  held: "⏸️ Not released: this version is already released with other code",
  superseded: "❌ Refused: a later version is live",
  unplanned: "⚠️ The platform gave no plan",
};

// What the first line counts, in the order it says them.
const TALLIES: readonly {
  readonly outcomes: readonly Outcome[];
  readonly say: (count: string) => string;
}[] = [
  { outcomes: ["released"], say: (count) => `✅ ${count} released` },
  { outcomes: ["held"], say: (count) => `⏸️ ${count} not released` },
  { outcomes: ["superseded"], say: (count) => `❌ ${count} refused` },
  { outcomes: ["unplanned"], say: (count) => `⚠️ ${count} with no plan` },
  { outcomes: ["live"], say: (count) => `➖ ${count} unchanged` },
];

const NOTES: Partial<Record<Outcome, string>> = {
  held: "A bundle that changed under a version already released stays unreleased, and what is live stays live. Raise the domain's `version` in its `package.json`, in this pull request or a later one, to release it.",
  unplanned:
    "The platform answers for a domain once its config names this repository for it, so a new domain has no plan until the platform team has added it. For any other domain, see its Plan job.",
  superseded:
    "Raise each ❌ domain's `version` past the one that is live before merging.",
};

function domains(count: number): string {
  return count === 1 ? "1 domain" : `${String(count)} domains`;
}

function folded(summary: string, body: readonly string[]): string[] {
  return [
    "<details>",
    `<summary>${summary}</summary>`,
    "",
    ...body,
    "",
    "</details>",
  ];
}

function table(
  heads: readonly string[],
  rows: readonly (readonly string[])[],
): string[] {
  return [
    `| ${heads.join(" | ")} |`,
    `|${heads.map(() => "---").join("|")}|`,
    ...rows.map((cells) => `| ${cells.join(" | ")} |`),
  ];
}

function tally(rows: readonly Row[]): string {
  return TALLIES.flatMap(({ outcomes, say }) => {
    const count = rows.filter((row) => outcomes.includes(row.outcome)).length;
    return count === 0 ? [] : say(String(count));
  }).join(" · ");
}

/**
 * @param environment The platform's environment the plan is for, which `main` releases to.
 * @param commit The pull request's commit the plan is for.
 */
export function renderPlan(
  plan: Plan,
  environment: string,
  commit: string,
): string {
  const lines = [MARKER, "### Release plan", ""];

  if (plan.rows.length === 0) {
    lines.push("There are no domains under `domains/` to release.");
    return lines.join("\n");
  }

  const changing = plan.rows.filter((row) => row.outcome !== "live");
  const unchanged = plan.rows.filter((row) => row.outcome === "live");
  const bundles = plan.rows.flatMap((row) =>
    row.bundle === undefined
      ? []
      : [[`\`${row.domain}\``, row.version, `\`${row.bundle}\``]],
  );

  lines.push(
    `On merge, in \`${environment}\`: ${tally(plan.rows)}`,
    "",
    "A domain is released when the `version` in its `package.json` is later than the one that is live.",
  );

  if (changing.length > 0) {
    const rows = table(
      ["Domain", "Version", "Live", "On merge"],
      changing.map((row) => [
        `\`${row.domain}\``,
        row.version,
        row.live,
        ON_MERGE[row.outcome],
      ]),
    );

    lines.push(
      "",
      ...(changing.length > FOLD_OVER
        ? folded(`${domains(changing.length)} this changes`, rows)
        : rows),
    );
  }

  for (const [outcome, note] of Object.entries(NOTES)) {
    if (plan.rows.some((row) => row.outcome === outcome)) {
      lines.push("", note);
    }
  }

  if (unchanged.length > 0) {
    lines.push(
      "",
      ...folded(
        `${domains(unchanged.length)} with nothing to release`,
        table(
          ["Domain", "Live"],
          unchanged.map((row) => [`\`${row.domain}\``, row.version]),
        ),
      ),
    );
  }

  if (bundles.length > 0) {
    lines.push(
      "",
      ...folded(
        "The bundles the platform was asked about",
        table(["Domain", "Version", "Bundle SHA-256"], bundles),
      ),
    );
  }

  lines.push("", `Planned for commit ${commit}.`);

  return lines.join("\n");
}
