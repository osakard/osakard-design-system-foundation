# Osakard Studio design system foundation

[![CI](https://github.com/osakard/osakard-design-system-foundation/actions/workflows/ci.yml/badge.svg)](https://github.com/osakard/osakard-design-system-foundation/actions/workflows/ci.yml)
[![Preview](https://github.com/osakard/osakard-design-system-foundation/actions/workflows/pages.yml/badge.svg)](https://osakard.github.io/osakard-design-system-foundation/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The design tokens every Osakard Studio app shares, as platform-agnostic JSON in the
[Design Tokens Community Group](https://www.designtokens.org/) 2025.10 format.

OSAKARD is a French trading card shop, and Osakard Studio builds its apps. The web and iOS apps
(the first one will be Osakard Pricing) each pull a version of this repository and turn it into
their own code. One source of truth, any number of platforms.

Version 0.0.x ships the colour primitives. Semantic tokens come next (see [Roadmap](#roadmap)).

## Principles

- **Two layers.** Primitives are raw values (`color.yellow.300`). Semantic tokens give them a role
  (`content.primary`) and always point to a primitive. Components read semantic tokens only; there
  are no component tokens.
- **Modes change references, never names.** Light and dark modes point the same semantic tokens
  to other primitives, so no component changes from one mode to the other.
- **Platform-agnostic.** No transformer, no CSS, no Swift here. Each app owns the transformer that
  fits it ([why](docs/consuming.md#why-transformers-live-in-the-apps)).
- **Validated.** Every token file is checked against the official DTCG schema and the rules of this
  repository, on every pull request.
- **Perceptual colour.** Colours are written in OKLCH, with an exact hex fallback. Each scale is
  built around its brand anchor, so the same step is not equally light across hues: the text colour
  a step takes is in [colour usage](docs/color-usage.md#text-on-a-colour).

## Colour primitives

| Token                        | Steps     | Anchor                                             |
| ---------------------------- | --------- | -------------------------------------------------- |
| `color.black`, `color.white` |           | `#000000`, `#ffffff`                               |
| `color.gray`                 | 50 to 950 | 50 `#f9f9f9` page background, 200 `#e6e6e6` border |
| `color.yellow`               | 50 to 950 | 300 `#ffde59`, the OSAKARD gold                    |
| `color.orange`               | 50 to 950 | 500 `#ff7a1a`                                      |
| `color.red`                  | 50 to 950 | 500 `#ee2f3b`                                      |
| `color.green`                | 50 to 950 | 500 `#22b357`                                      |
| `color.lilac`                | 50 to 950 | 500 `#8c52ff`, the OSAKARD lilac                   |

**[See every swatch](https://osakard.github.io/osakard-design-system-foundation/)**, with its OKLCH value and its text contrast. `npm run preview` builds
the same page into `dist/index.html`; the Preview workflow publishes it on GitHub Pages at each
push on `main`.

## Getting started

```sh
npm ci
npm run check
```

Node.js 24 runs the TypeScript sources directly: there is no build step. The commands are listed
in [CONTRIBUTING.md](CONTRIBUTING.md#setup).

## Repository layout

```text
tokens/
  primitives/        Raw values (colour today)
  semantic/          Roles pointing to primitives (next)
src/                 Token loading, colour maths, validation rules
scripts/             validate, build-preview, update-schema
tests/               Rule and colour tests (node:test)
schemas/dtcg/        Official DTCG 2025.10 JSON Schema, vendored
docs/                Guidelines
```

## Guidelines

- [Naming](docs/naming.md)
- [Adding a token](docs/adding-a-token.md)
- [Using the foundation in an app](docs/consuming.md)
- [Colour usage](docs/color-usage.md)

## Roadmap

- Semantic tokens: content, background and elevation, border, status colours.
- Light and dark modes: one set of semantic tokens per mode, checked to declare the same names.
- Contrast checks for every semantic text and background pair, in both modes.
- Typography, corner, shadow and motion tokens.

## Versions

Releases are git tags (`v0.0.1`). The [changelog](CHANGELOG.md) lists every change, and
[docs/consuming.md](docs/consuming.md#versions) says what makes a version major, minor or patch.

## License

The code and token files are under the [MIT License](LICENSE). The OSAKARD and Osakard Studio names
and logos are not covered by it.
