# Changelog

Every notable change of the foundation. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/), read for tokens as
[docs/consuming.md](docs/consuming.md#versions) explains.

## [Unreleased]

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

[Unreleased]: https://github.com/osakard/osakard-design-system-foundation/compare/v0.0.1...HEAD
[0.0.1]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.0.1
