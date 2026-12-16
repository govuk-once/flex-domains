// Gathers what the build left, for the jobs that ask the platform about it and release it: each
// domain's bundle and the version beside it.

import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";

/** The platform's rule for a domain's name. A name that breaks it is never part of a path. */
export const PLATFORM_NAME = /^[a-z](?:[a-z0-9-]{0,30}[a-z0-9])?$/;

const BUILT = ["bundle.zip", "version"];

function directories(dir: string): string[] {
  if (!existsSync(dir)) return [];

  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

/** The checkout's domains, in order: each directory under `domains/` with a `package.json`. */
export function listDomains(root: string): string[] {
  return directories(path.join(root, "domains"))
    .filter((name) =>
      existsSync(path.join(root, "domains", name, "package.json")),
    )
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Copies each domain's bundle and version under `out`, laid out as in the checkout, so a job that
 * has no checkout finds them where the build left them.
 *
 * @returns The domains' names, in order.
 */
export function gatherBundles(root: string, out: string): string[] {
  const names = listDomains(root);

  for (const name of names) {
    if (!PLATFORM_NAME.test(name)) {
      throw new Error(
        "A directory under domains/ is not named as the platform names a domain: lowercase letters, digits and hyphens, starting with a letter",
      );
    }

    const dist = path.join("domains", name, "dist");
    mkdirSync(path.join(out, dist), { recursive: true });

    for (const file of BUILT) {
      if (existsSync(path.join(root, dist, file))) {
        copyFileSync(path.join(root, dist, file), path.join(out, dist, file));
      }
    }
  }

  return names;
}
