# CLAUDE.md

This repository holds the GOV.UK app's Flex domains, one per directory under `domains/`, in a
pnpm and Turborepo monorepo. `README.md` covers the layout, the commands and the pipeline.

The platform, the domain SDK and the gateways live in `govuk-once/flex-platform`. Its docs, under
`docs/src/content/docs/domains/` and `gateways/`, are the source of truth for what a domain may
declare, what a handler is given and returns, and what each gateway operation takes.

- A domain reaches an upstream only through its gateway's client: the `domain` lint preset refuses
  direct network calls.
- Code against the SDK and gateway client versions a domain installs, not the platform's `main`,
  which can be ahead of what is published.
- Use pnpm, never npm or npx.
