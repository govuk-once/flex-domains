// What merging a pull request releases, for each domain, from what the platform answered when it
// was asked what releasing the domain's bundle as its version would do.
//
// A domain is released when its version is later than the one that is live. A bundle that changes
// under the same version is held back until a later pull request raises the version.

/** The platform's answers, as its plan action gives them. */
export const PLATFORM_OUTCOMES = [
  "release",
  "live",
  "held",
  "superseded",
] as const;

export type PlatformOutcome = (typeof PLATFORM_OUTCOMES)[number];

/** What the plan action answered for a domain. */
export interface DomainPlan {
  /** Not set when the platform gave no answer, as for a domain its config doesn't name yet. */
  readonly outcome: PlatformOutcome | undefined;
  /** The version the bundle was built as. */
  readonly version: string | undefined;
  /** The version that is live, where the platform records one. */
  readonly liveVersion: string | undefined;
  /** The SHA-256 of the bundle the answer is for, in hex. */
  readonly sha256: string | undefined;
}

/** Each domain's answer, by the domain's name. */
export type Plans = ReadonlyMap<string, DomainPlan>;

export type Outcome =
  /** The platform would release it, so `main` does. */
  | "released"
  /** The version is already live, with this bundle. */
  | "live"
  /** The version already names another bundle, so the changes wait for a later version. */
  | "held"
  /** A later version is live, so the platform would refuse this one. */
  | "superseded"
  /** The platform gave no answer. */
  | "unplanned";

export interface Row {
  readonly domain: string;
  /** The version the merge would have, as the table shows it. */
  readonly version: string;
  /** The version that is live, as the table shows it. */
  readonly live: string;
  /** The SHA-256 of the bundle that was planned, where the platform was given one. */
  readonly bundle: string | undefined;
  readonly outcome: Outcome;
}

export interface Plan {
  readonly rows: readonly Row[];
  /** Whether the platform would refuse none of the domains. */
  readonly ok: boolean;
  /** Whether the merge releases or holds back anything, so the plan is worth a comment. */
  readonly changes: boolean;
}

// A name or a version goes into a table in a comment, and a pull request sets both. Anything but
// plain characters is replaced.
function shown(value: string | undefined): string {
  if (value === undefined || value === "") return "none";
  return value.slice(0, 40).replaceAll(/[^A-Za-z0-9._-]/g, "?");
}

const SHA256 = /^[0-9a-f]{64}$/;

function outcomeOf(plan: DomainPlan | undefined): Outcome {
  if (plan?.outcome === undefined) return "unplanned";
  return plan.outcome === "release" ? "released" : plan.outcome;
}

/**
 * @param domains Every domain the merge would have, by name.
 * @param plans What the platform answered for each. A domain with no answer is shown as one.
 */
export function planRelease(domains: readonly string[], plans: Plans): Plan {
  const rows = [...new Set(domains)]
    .sort((a, b) => a.localeCompare(b))
    .map((domain): Row => {
      const plan = plans.get(domain);

      return {
        domain: shown(domain),
        version: shown(plan?.version),
        live: shown(plan?.liveVersion),
        bundle: SHA256.test(plan?.sha256 ?? "") ? plan?.sha256 : undefined,
        outcome: outcomeOf(plan),
      };
    });

  return {
    rows,
    ok: rows.every((row) => row.outcome !== "superseded"),
    changes: rows.some((row) => row.outcome !== "live"),
  };
}
