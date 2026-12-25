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
| `npm run preview`       | Builds the token preview in `dist/index.html`             |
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

`main` changes only through a pull request, releases included.

1. On a branch, in `CHANGELOG.md`, turn "Unreleased" into the version and its date:
   `## [0.0.2] - 2027-01-15`, then add a new empty `## [Unreleased]` above it. At the end of the
   file, point `[Unreleased]` to `compare/v0.0.2...HEAD` and add
   `[0.0.2]: <repository URL>/releases/tag/v0.0.2`.
2. Set the same version in `package.json` and `package-lock.json`
   (`npm version 0.0.2 --no-git-tag-version`), and in the examples of the
   [README](README.md#versions) and [docs/consuming.md](docs/consuming.md#how-an-app-gets-a-version).
   For a new family of tokens, add the version it starts at to `docs/consuming.md`.
3. Open a pull request named `Release 0.0.2`, and squash and merge it once CI passes.
4. Tag the merged commit on `main`, then push the tag. A pushed tag cannot be moved or deleted, so
   check the commit first:

   ```sh
   git switch main
   git pull --ff-only
   git tag -a v0.0.2 -m v0.0.2
   git push origin v0.0.2
   ```

5. Create the GitHub release from the tag, with the changelog section of the version as its notes.
   Apps pick the new tag up through their own workflow.
