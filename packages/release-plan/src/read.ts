// Reads what the pull request's jobs left for the report: each domain's answer from the platform,
// as a file of the plan action's outputs.

import { readFileSync } from "node:fs";
import path from "node:path";

import { PLATFORM_NAME } from "./gather.ts";
import type { DomainPlan, PlatformOutcome } from "./plan.ts";
import { PLATFORM_OUTCOMES } from "./plan.ts";

function read(file: string): string | undefined {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
}

function parsed(text: string | undefined): Record<string, unknown> {
  if (text === undefined) return {};

  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

// A step's output that was never set is an empty string.
function text(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * Each domain's answer, from `<dir>/<domain>.json`, which holds the plan action's outputs. A
 * domain with no file, or a file that holds no outcome the platform gives, has no answer. A plan
 * that failed gave no version, so the one in the domain's `package.json`, under `root`, is shown.
 */
export function readPlans(
  dir: string,
  domains: readonly string[],
  root: string,
): Map<string, DomainPlan> {
  const plans = new Map<string, DomainPlan>();

  for (const domain of domains) {
    if (!PLATFORM_NAME.test(domain)) continue;

    const answer = parsed(read(path.join(dir, `${domain}.json`)));
    const manifest = parsed(
      read(path.join(root, "domains", domain, "package.json")),
    );

    plans.set(domain, {
      outcome: PLATFORM_OUTCOMES.find(
        (known): known is PlatformOutcome => known === answer.outcome,
      ),
      version: text(answer.version) ?? text(manifest.version),
      liveVersion: text(answer["live-version"]),
      sha256: text(answer.sha256),
    });
  }

  return plans;
}
