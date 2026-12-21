# Changelog

Every notable change of the foundation. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/), read for tokens as
[docs/consuming.md](docs/consuming.md#versions) explains.

## [Unreleased]

### Added

- Semantic colour tokens for a destructive action: `background.destructive`, with hover and pressed
  states, and `content.on-destructive`. `danger` stays the status of a message.
- Semantic colour tokens for tooltips and toasts, `background.inverse` and `content.inverse`, and
  for the veil behind a modal, `background.scrim`.
- A translucent primitive, `color.black-translucent`: black at 50% opacity, for the scrim.
- Contrast checks for the new text pairs, and a refusal of any contrast pair on a translucent colour,
  whose contrast depends on what lies under it.
- The scrim in the preview, over a pattern, and the new text tokens on the fill they are made for.
- Guidelines for destructive actions, the inverse surface and the scrim.

## [0.1.0] - 2026-12-18

### Added

- Semantic colour tokens in light and dark modes: `background`, `content` and `border`, with hover
  and pressed states and a two-band focus ring.
- A resolver document, `tokens/osakard.resolver.json`, that says which files make up each mode.
- Validation that both modes declare the same tokens, that every pair meant to be used together
  reaches its contrast minimum in both modes, and that the resolver matches the token files.
- Every semantic token in the preview, in both modes, on the page background of its mode.
- Every token listed in the README, with a test that keeps the lists in line with the token files.
- Guidelines for semantic names, states and focus.

## [0.0.1] - 2026-12-12

First release.

### Added

- Colour primitives in the DTCG 2025.10 format, in OKLCH with hex fallbacks: `black`, `white`, and
  scales from 50 to 950 for `gray`, `yellow`, `orange`, `red`, `green` and `lilac`.
- Validation against the official DTCG 2025.10 JSON Schema, plus file, type, duplicate, naming,
  layering, colour and scale rules, run in CI on every pull request.
- Tests that keep the contrast tables of the colour usage guide in line with the tokens.
- A colour preview generated from the tokens and published on GitHub Pages.
- Guidelines: naming, adding a token, using the foundation in an app, colour usage.
- Security policy, issue templates and pull request template.

[Unreleased]: https://github.com/osakard/osakard-design-system-foundation/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.1.0
[0.0.1]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.0.1
