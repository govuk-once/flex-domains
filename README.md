# flex-domains

The GOV.UK app's [Flex](https://github.com/govuk-once/flex-platform) domains, in one Turborepo
monorepo. Each domain is written with the domain SDK, calls its upstreams through their gateways'
clients, and is released to the platform by its own pipeline job.

| Path | What it holds |
|---|---|
| `domains/<name>/` | One domain, its directory named as the platform's config names it |
| `packages/eslint-config/` | The lint rules: `base`, as the platform's, and `domain`, which adds a ban on direct network calls |
| `packages/tsconfig/` | The TypeScript config every package extends |
| `packages/vitest-config/` | The Vitest config every package's tests use, with coverage for SonarQube |

There are no domains here yet.

## Working here

Use Node 26 (`.nvmrc`) and the pnpm version pinned in `package.json`.

The domain SDK, `@govuk-once/flex-domain-sdk`, the gateway client,
`@govuk-once/flex-gateway-client`, and each gateway's client, such as
`@govuk-once/flex-gateway-udp-client`, come from GitHub Packages. A gateway's client stays a
release candidate, such as `0.2.0-rc.558`, until the gateway is in production. `.npmrc` names the
registry for the scope. The token goes in your own `~/.npmrc`, since pnpm does not read one from
the environment in the project's:

```ini
//npm.pkg.github.com/:_authToken=<a personal access token (classic) with read:packages>
```

CI writes the line with the workflow's `GITHUB_TOKEN`.

```bash
pnpm install          # install dependencies
pnpm lint             # eslint, in every package
pnpm typecheck        # tsc --noEmit, in every package
pnpm test             # vitest run, in every package
pnpm build            # flex build: each domain's dist/bundle.zip
```

Each runs through Turborepo, which caches a task's result until the package, or a workspace
package it depends on, changes. To run one package's, filter it:
`pnpm turbo run test --filter=@repo/domain-<name>`.

## Adding a domain

1. Create `domains/<name>/`, named as the platform's config will name the domain, with a
   `package.json` like this. Install the client of each gateway it calls too, such as
   `@govuk-once/flex-gateway-udp-client`, at its exact version:

   ```json
   {
     "name": "@repo/domain-<name>",
     "version": "0.1.0",
     "private": true,
     "type": "module",
     "license": "MIT",
     "scripts": {
       "build": "flex build src/domain.ts",
       "lint": "eslint src/ test/",
       "typecheck": "tsc --noEmit",
       "test": "vitest run"
     },
     "dependencies": {
       "@govuk-once/flex-domain-sdk": "0.2.2",
       "@govuk-once/flex-gateway-client": "0.2.1",
       "zod": "4.6.7"
     },
     "devDependencies": {
       "@repo/eslint-config": "workspace:*",
       "@repo/tsconfig": "workspace:*",
       "@repo/vitest-config": "workspace:*",
       "@types/node": "24.19.2",
       "eslint": "10.16.0",
       "typescript": "6.0.3",
       "vitest": "5.1.2"
     }
   }
   ```

2. Add its configs:

   ```ts
   // eslint.config.ts
   export { domain as default } from "@repo/eslint-config";

   // vitest.config.ts
   import { createVitestConfig } from "@repo/vitest-config";

   export default createVitestConfig();
   ```

   ```json
   // tsconfig.json
   {
     "extends": "@repo/tsconfig/base.json",
     "include": ["src", "test", "*.config.ts"]
   }
   ```

3. Declare its routes in `src/domain.ts` with `defineDomain`, named `<name>`. `flex build` builds
   the function from its default export. The platform's
   [domain docs](https://github.com/govuk-once/flex-platform/tree/main/docs/src/content/docs/domains)
   cover the SDK.

## The pipeline

Every pull request runs `.github/workflows/ci-pr-quality-checks.yml`: a secret scan, lint, type
check, tests and each domain's build, a SonarQube scan, and a dependency review. Its title is
checked as `<KEY>-<number> <type>: <description>`, where the key is any Jira project's, such as
`FLEX-123`, since it is squash merged onto `main`.

A push to `main` runs the same checks.
