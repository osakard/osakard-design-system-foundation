# Contributing

This repository is the design foundation of Osakard Studio's own apps, kept by one maintainer.
Issues are welcome, about an error in the tokens, the docs or the tooling. Report a security
issue privately instead, as [SECURITY.md](SECURITY.md) explains. Pull requests are by
invitation: open an issue first.

## Setup

Node.js 24 or later (`.nvmrc`), then:

```sh
npm ci
npm run check
```

TypeScript runs directly on Node.js (type stripping): no build step.

| Command                 | Does                                                      |
| ----------------------- | --------------------------------------------------------- |
| `npm run check`         | Everything CI runs: format, types, tokens, tests, preview |
| `npm run format:check`  | Checks formatting without writing                         |
| `npm run typecheck`     | Type-checks with `tsc`                                    |
| `npm run validate`      | Checks the token files against every rule                 |
| `npm test`              | Runs the test suite                                       |
| `npm run preview`       | Builds the colour preview in `dist/index.html`            |
| `npm run format`        | Formats every file with Prettier                          |
| `npm run schema:update` | Downloads the official DTCG schema again                  |

## Changing tokens

Read [docs/adding-a-token.md](docs/adding-a-token.md) and [docs/naming.md](docs/naming.md) first.
Every pull request that changes tokens, docs or tooling adds a line to `CHANGELOG.md` under
"Unreleased" (dependency updates excepted).

## Commit messages

One line: a verb in the imperative, then what changes. Capital first letter, no final period, at
most 50 characters, in English.

```text
Add repository setup
Add semantic content tokens
Add semantic border tokens
Fix hex fallback of orange 800
Remove unused status tokens
Rename border tokens to stroke
Document the release process
Release 0.0.1
```

Not like this:

```text
added tokens            (past tense, lowercase)
feat: add tokens        (prefix)
Fix stuff.              (vague, final period)
```

When the reason is not obvious, add a body after a blank line: why, not how. A commit written with
Claude Code ends with its trailer:

```text
Add colour primitives

Scales are built in OKLCH, spaced on lightness around each brand
anchor, so that their steps darken at a steady rate.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Releasing

1. In `CHANGELOG.md`, turn "Unreleased" into the version and its date: `## [0.0.2] - 2027-01-15`,
   then add a new empty `## [Unreleased]` above it. At the end of the file, point `[Unreleased]` to
   `compare/v0.0.2...HEAD` and add `[0.0.2]: <repository URL>/releases/tag/v0.0.2`.
2. Set the same version in `package.json` and in the example of
   [docs/consuming.md](docs/consuming.md#how-an-app-gets-a-version).
3. Commit `Release 0.0.2`, then tag it: `git tag v0.0.2`.
4. Push the commit and the tag. Apps pick the new tag up through their own workflow.
