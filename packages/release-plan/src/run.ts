// The commands the pipeline runs, each from the checkout. `gather` hands the build's bundles to
// the jobs that ask the platform about them and release them. `report`, on a pull request, takes
// what the platform answered for each domain, and hands the plan to the job as its summary and
// its outputs.
//
// Neither takes a path. Each finds its files in the checkout it is run from, so no argument is
// ever part of one.

import { randomUUID } from "node:crypto";
import path from "node:path";
import { parseArgs } from "node:util";

import { gatherBundles, listDomains } from "./gather.ts";
import { planRelease } from "./plan.ts";
import { readPlans } from "./read.ts";
import { renderPlan } from "./render.ts";

/** What a command reaches outside itself through, which a test replaces. */
export interface Io {
  readonly args: readonly string[];
  /** The checkout the command is run from. */
  readonly cwd: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly print: (text: string) => void;
  readonly appendFile: (file: string, text: string) => void;
}

/** Where `gather` copies the bundles to, under the checkout. The workflow uploads it. */
export const BUNDLES = path.join("release-plan", "bundles");

/** Where `report` finds each domain's answer, under the checkout. The workflow fills it. */
export const ANSWERS = path.join("release-plan", "answers");

const USAGE =
  "Usage: release-plan gather, or release-plan report --environment <the platform's environment> --commit <the pull request's commit>, each run from the checkout";

// The commit goes into the comment as it is given, so it is only ever a commit's full name.
const COMMIT = /^[0-9a-f]{40}$/;

function output({ env, appendFile }: Io, lines: readonly string[]): void {
  if (env.GITHUB_OUTPUT !== undefined) {
    appendFile(env.GITHUB_OUTPUT, [...lines, ""].join("\n"));
  }
}

/** The output the workflow reads: `domains`, the domains' names as a JSON array. */
function gather(io: Io): void {
  if (io.args.length > 0) throw new Error(USAGE);

  const domains = JSON.stringify(
    gatherBundles(io.cwd, path.join(io.cwd, BUNDLES)),
  );

  io.print(`The domains to plan: ${domains}`);
  output(io, [`domains=${domains}`]);
}

/**
 * The outputs the workflow reads: `changes` and `comment`. Fails, once it has given them, on a
 * plan with a domain the platform would refuse.
 */
function report(io: Io): void {
  const { values } = parseArgs({
    args: [...io.args],
    options: {
      environment: { type: "string" },
      commit: { type: "string" },
    },
  });
  const { environment, commit } = values;

  if (
    environment === undefined ||
    commit === undefined ||
    !COMMIT.test(commit)
  ) {
    throw new Error(USAGE);
  }

  const domains = listDomains(io.cwd);
  const plan = planRelease(
    domains,
    readPlans(path.join(io.cwd, ANSWERS), domains, io.cwd),
  );
  const comment = renderPlan(plan, environment, commit);

  io.print(comment);

  if (io.env.GITHUB_STEP_SUMMARY !== undefined) {
    io.appendFile(io.env.GITHUB_STEP_SUMMARY, `${comment}\n`);
  }

  // A delimiter no comment can hold, so no line of the comment ends the output early.
  const delimiter = `comment-${randomUUID()}`;

  output(io, [
    `changes=${String(plan.changes)}`,
    `comment<<${delimiter}`,
    comment,
    delimiter,
  ]);

  if (!plan.ok) {
    throw new Error(
      "The release plan has a domain the platform would refuse. See the plan's comment on the pull request, or this job's summary.",
    );
  }
}

const COMMANDS: Readonly<Record<string, (io: Io) => void>> = { gather, report };

/** Runs the command the first argument names, with the rest as its own. */
export function run(io: Io): void {
  const [name, ...args] = io.args;
  const command = COMMANDS[name ?? ""];

  if (command === undefined) throw new Error(USAGE);

  command({ ...io, args });
}

/**
 * Runs the command, and says what stopped it as GitHub shows an error.
 *
 * @returns The exit code for the process.
 */
export function main(io: Io): number {
  try {
    run(io);
    return 0;
  } catch (error) {
    io.print(
      `::error::${String(error instanceof Error ? error.message : error)}`,
    );
    return 1;
  }
}
