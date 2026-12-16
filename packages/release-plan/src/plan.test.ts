import { describe, expect, it } from "vitest";

import type { DomainPlan } from "./plan.ts";
import { planRelease } from "./plan.ts";

function rowOf(plan: Partial<DomainPlan> | undefined) {
  const planned = planRelease(
    ["udp"],
    new Map(
      plan === undefined
        ? []
        : [
            [
              "udp",
              {
                outcome: plan.outcome,
                version: plan.version,
                liveVersion: plan.liveVersion,
                sha256: plan.sha256,
              },
            ],
          ],
    ),
  );

  return { plan: planned, row: planned.rows[0] };
}

function answer(
  outcome: DomainPlan["outcome"],
  version: string,
  liveVersion: string,
): DomainPlan {
  return { outcome, version, liveVersion, sha256: undefined };
}

describe("planRelease", () => {
  it("releases a domain the platform would release", () => {
    const { plan, row } = rowOf({
      outcome: "release",
      version: "1.3.0",
      liveVersion: "1.2.3",
    });

    expect(row).toEqual({
      domain: "udp",
      version: "1.3.0",
      live: "1.2.3",
      bundle: undefined,
      outcome: "released",
    });
    expect(plan).toMatchObject({ ok: true, changes: true });
  });

  it("releases a domain with nothing live yet", () => {
    const { row } = rowOf({ outcome: "release", version: "0.1.0" });

    expect(row).toMatchObject({ live: "none", outcome: "released" });
  });

  it("holds back a version that is already another bundle", () => {
    const { plan, row } = rowOf({
      outcome: "held",
      version: "1.4.0",
      liveVersion: "1.4.0",
    });

    expect(row).toEqual({
      domain: "udp",
      version: "1.4.0",
      live: "1.4.0",
      bundle: undefined,
      outcome: "held",
    });
    expect(plan).toMatchObject({ ok: true, changes: true });
  });

  it("has nothing to do for a version that is live", () => {
    const { plan, row } = rowOf({
      outcome: "live",
      version: "2.0.1",
      liveVersion: "2.0.1",
    });

    expect(row).toMatchObject({ outcome: "live" });
    expect(plan).toMatchObject({ ok: true, changes: false });
  });

  it("is not ok when a later version is live", () => {
    const { plan, row } = rowOf({
      outcome: "superseded",
      version: "1.2.2",
      liveVersion: "1.2.3",
    });

    expect(row).toMatchObject({ outcome: "superseded", live: "1.2.3" });
    expect(plan).toMatchObject({ ok: false, changes: true });
  });

  it("shows a domain the platform gave no answer for, and stays ok", () => {
    const { plan, row } = rowOf({ outcome: undefined, version: "0.1.0" });

    expect(row).toEqual({
      domain: "udp",
      version: "0.1.0",
      live: "none",
      bundle: undefined,
      outcome: "unplanned",
    });
    expect(plan).toMatchObject({ ok: true, changes: true });
  });

  it("shows a domain with no answer at all", () => {
    const { row } = rowOf(undefined);

    expect(row).toEqual({
      domain: "udp",
      version: "none",
      live: "none",
      bundle: undefined,
      outcome: "unplanned",
    });
  });

  it("shows the bundle's hash where the platform was given one", () => {
    const sha256 = "5674f39c".repeat(8);
    const { row } = rowOf({ outcome: "release", version: "1.3.0", sha256 });

    expect(row).toMatchObject({ bundle: sha256 });
  });

  it("shows a name and a version in plain characters", () => {
    const plan = planRelease(
      ["UDP |`x`"],
      new Map([
        [
          "UDP |`x`",
          {
            outcome: "live",
            version: "1 | <b>",
            liveVersion: "",
            sha256: "`<b>|",
          },
        ],
      ]),
    );

    expect(plan.rows[0]).toMatchObject({
      domain: "UDP???x?",
      version: "1????b?",
      live: "none",
      bundle: undefined,
    });
  });

  it("decides each domain on its own, in name order, once each", () => {
    const plan = planRelease(
      ["uns", "dwp", "udp", "dwp"],
      new Map<string, DomainPlan>([
        ["uns", answer("live", "2.0.1", "2.0.1")],
        ["dwp", answer("held", "1.4.0", "1.4.0")],
        ["udp", answer("release", "1.3.0", "1.2.3")],
      ]),
    );

    expect(plan.rows.map((row) => [row.domain, row.outcome])).toEqual([
      ["dwp", "held"],
      ["udp", "released"],
      ["uns", "live"],
    ]);
  });

  it("has no rows, and nothing to say, when there are no domains", () => {
    expect(planRelease([], new Map())).toEqual({
      rows: [],
      ok: true,
      changes: false,
    });
  });
});
