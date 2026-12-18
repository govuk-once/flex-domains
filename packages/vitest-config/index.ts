import type { TestUserConfig } from "vitest/config";
import { configDefaults, defineConfig } from "vitest/config";

export function createVitestConfig(overrides: TestUserConfig = {}) {
  return defineConfig({
    test: {
      globals: false,
      environment: "node",
      // A new package may not have tests yet; don't fail its `test` task over it.
      passWithNoTests: true,
      // Each package's own module cache, under its root. By default every package shares one at
      // the workspace root, and each run clears it when the lockfile changes, so packages tested
      // in parallel delete it under each other and fail with ENOTEMPTY.
      fsModuleCachePath: "node_modules/.vitest-cache",
      coverage: {
        provider: "v8",
        reporter: ["text", "lcov"],
      },
      ...overrides,
    },
  });
}

/** Where a domain's test clients send, as the domain SDK's `testTarget` answers. */
type TestTarget = "in-process" | "deployed";

/**
 * A domain's config, given where its test clients send: `testTarget()`, from the domain's own
 * `@govuk-once/flex-domain-sdk/testing/target`. Its `*.e2e.test.ts` files call deployed gateways,
 * so they run only against the deployed domain, through the platform's test action, and are left
 * out everywhere else. In process, they would fail.
 */
export function createDomainVitestConfig(target: TestTarget) {
  return createVitestConfig({
    exclude: [
      ...configDefaults.exclude,
      ...(target === "deployed" ? [] : ["**/*.e2e.test.ts"]),
    ],
  });
}
