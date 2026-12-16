// The command the pipeline runs, from the checkout. `gather` hands the build's bundles to the
// jobs that ask the platform about them and release them.
//
// It takes no path. It finds its files in the checkout it is run from, so no argument is ever
// part of one.

import path from "node:path";

import { gatherBundles } from "./gather.ts";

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

const USAGE = "Usage: release-plan gather, run from the checkout";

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

const COMMANDS: Readonly<Record<string, (io: Io) => void>> = { gather };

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
