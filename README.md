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
| `packages/release-plan/` | The pull request's release plan, as `pnpm release-plan`: gathers each domain's bundle, and writes the comment of what the merge releases |

| Domain | What it serves |
|---|---|
| `udp` | The app user's record in the User Data Platform: `GET /v1/users/me` and `PATCH /v1/users/me/notifications` |
| `uns` | The app user's notification centre, from the Unified Notification Service: `GET /v1/notifications`, and `GET`, `DELETE` and `PATCH .../status` of `/v1/notifications/{notificationId}` |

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
pnpm test             # vitest run, in every package: unit and api tests, in process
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
       "@govuk-once/flex-domain-sdk": "0.4.0",
       "@govuk-once/flex-gateway-client": "0.3.0",
       "zod": "4.6.7"
     },
     "devDependencies": {
       "@repo/eslint-config": "workspace:*",
       "@repo/tsconfig": "workspace:*",
       "@repo/vitest-config": "workspace:*",
       "@types/node": "26.6.12",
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

   // vitest.config.ts: leaves the e2e tests out, but for in the pipeline's test job
   import { testTarget } from "@govuk-once/flex-domain-sdk/testing/target";
   import { createDomainVitestConfig } from "@repo/vitest-config";

   export default createDomainVitestConfig(testTarget());
   ```

   ```json
   // tsconfig.json
   {
     "extends": "@repo/tsconfig/base.json",
     "include": ["src", "test", "*.config.ts"]
   }
   ```

3. Declare its routes in `src/domain.ts` with `defineDomain`, named `<name>`. `flex build` builds
   the function from its default export. A route that answers with one gateway operation's result
   names it in `call` and needs no handler. The platform's
   [domain docs](https://github.com/govuk-once/flex-platform/tree/main/docs/src/content/docs/domains)
   cover the SDK.
4. Test it under `test/`, each file named for its kind, which `createTestClient` holds it to:

   | File | Runs | Its test clients |
   |---|---|---|
   | `*.api.test.ts` | In process, and against the released domain | `gateways: "mocked"`: each gateway answers from its fixtures |
   | `*.e2e.test.ts` | Against the released domain only | At least one gateway `"deployed"`, so the upstream answers |
   | Any other `*.test.ts` | In process only | None: a unit test, which may mock anything |

   Lint refuses `vi.mock` and the like in api and e2e tests, which the released domain never sees.
   The platform's [testing docs](https://github.com/govuk-once/flex-platform/blob/main/docs/src/content/docs/domains/testing.md)
   cover the harness.
5. Ask the platform team to name this repository as the one that may release it, in the
   platform's `infra/app/src/config/domains.ts`.

The pipeline finds the domain by its directory, so nothing is added to a workflow.

## The pipeline

Every pull request runs `.github/workflows/ci-pr-quality-checks.yml`: a secret scan, lint, type
check, tests and each domain's build, a SonarQube scan, and a dependency review. Its title is
checked as `<KEY>-<number> <type>: <description>`, where the key is any Jira project's, such as
`FLEX-123`, since it is squash merged onto `main`.

A push to `main` runs the same checks, then releases each domain whose version is later than the
one that is live. `.github/workflows/_domains.yml` builds every domain's bundle, and is the one
place that says where they are released: the `development` environment of the platform's
`platform-prod` stage. Each domain then has a run of `.github/workflows/_release-domain.yml`,
which asks the platform what releasing the bundle would do, with the platform's plan action. Where
the answer is that it would be released, the platform's release action uploads the bundle,
releases it and waits for it to be live. The platform's test action then runs the domain's
`*.api.test.ts` files against it, then its `*.e2e.test.ts` files, each caller a new test user, and
also runs them when the bundle was already live. A held bundle isn't tested, since what is live is
other code. All three actions are pinned to a commit. One run releases at a
time, so two pushes release in the order they were made. No job holds AWS credentials, and only
the test job installs anything while it can ask for a token. The platform takes the release only
when all three hold:

- **The repository.** The platform's config names this repository, by GitHub's IDs for it and its
  owner, as the one that may release the domain.
- **The GitHub environment.** The job runs in the GitHub environment `development`, named for the
  platform's. Who may run a job there is set in this repository's settings, under Environments.
- **The address.** The job's token is made out to the pipeline API's address and is good nowhere
  else.

### Versions and releases

A domain's bundle is uploaded as the `version` in its own `package.json`: `MAJOR.MINOR.PATCH` and
nothing more. Raising that version is what releases the domain, each domain on its own. The
platform decides, and the pipeline asks it before it releases anything:

- **A domain whose version is later than the one that is live is released.** The release carries
  everything merged since the domain's last one.
- **A domain whose version is as it was is not released.** The platform holds each version as one
  bundle for good, so a changed bundle under the same version is held back: its release job is
  skipped, the plan job's summary says why, and what is live stays live. So a change can be merged
  without a release, and released later by a pull request that raises the version.
- **Versions only go up.** The platform refuses a version earlier than the one that is live, and
  the domain's plan job fails.

Every run of the pipeline asks again, so a release that failed is tried by the next push, and
running the pipeline by hand, from the Actions tab, releases only what the platform would.

`.github/workflows/ci-pr-release-plan.yml` asks the same of every pull request, and leaves one
comment on a pull request whose merge releases a domain or holds one back, which each push
updates:

> On merge, in `development`: ✅ 1 released · ⏸️ 1 not released · ➖ 1 unchanged
>
> | Domain | Version | Live | On merge |
> |---|---|---|---|
> | `dwp` | 1.4.0 | 1.4.0 | ⏸️ Not released: this version is already released with other code |
> | `udp` | 1.3.0 | 1.2.3 | ✅ Released |

The table has the domains the merge changes, and is folded away when there are more than ten.
Under it, folded away, are the domains with nothing to release, and the SHA-256 of each bundle
the platform was asked about. The check's summary has the same on every pull request. The answers
are the platform's when the check ran, for the bundle the merge would build, so anything that
changes a bundle's bytes counts, an SDK upgrade included. The check fails on a version earlier
than the one that is live.

The platform answers for a domain only once its config names this repository for it. Until then
a new domain shows as having no plan, which fails nothing on the pull request, and its plan job
fails on `main`.
