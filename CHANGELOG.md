# Changelog

Every notable change of the foundation. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/), read for tokens as
[docs/consuming.md](docs/consuming.md#versions) explains.

## [Unreleased]

## [0.3.0] - 2026-12-25

Sizes and two large text styles join the foundation. No existing value changes.

### Added

- Text styles for a name or a figure shown large in its own letter case: `typography.body.x-large`
  and `typography.body.x-large-strong`.
- Sizes: `control-height.small` and `control-height.medium`, the smallest height of a control,
  `icon-size.small`, and the `size` primitives, on the same 4 px rule as `space`.

### Changed

- The use of `padding.small`: at the top and bottom of a control, it is for the medium size only,
  since a small control takes no padding there.

## [0.2.0] - 2026-12-22

Shadows, space, corners, border widths and typography join the colours. One existing token changes:
`border.default`, in dark mode.

### Added

- Semantic colour tokens for a destructive action, `background.destructive`, with hover and pressed
  states, and `content.on-destructive`. `danger` stays the status of a message.
- `background.scrim`, the veil behind a modal, and its translucent primitive,
  `color.black-translucent`: black at 50% opacity.
- Shadows: `shadow.low` and `shadow.high`, pointing to a faint pair of primitives in light mode and
  to a stronger pair in dark mode, `shadow.100` to `shadow.400`.
- Space and corners: `padding` inside an element, `spacing` between elements and `corner`, named by
  size, and the `space` and `radius` primitives, on a 4 px grid.
- Border widths: `border-width.thin` and `border-width.thick`, and the `stroke` primitives.
  `border` stays the root of border colours.
- Typography: ten text styles, `typography.display`, three headings, two labels, three body styles
  and `typography.caption`, and the `font-family`, `font-weight`, `font-size`, `line-height` and
  `letter-spacing` primitives. `typography.body.medium-strong` is `typography.body.medium` in
  semi-bold, for the text that leads its row.
- Validation of shadows, dimensions and text styles: every property is present and well formed,
  every dimension is in px, and a numbered step holds its value.
- Validation that only colours and shadows change with the mode, that no scale step starts with a
  zero (`50`, not `050`), that alpha stays between 0 and 1, and that no contrast pair uses a
  translucent colour.
- Every new token in the preview and in the README, with tests that keep the README and the naming
  guide in line with the token files.
- Guidelines for destructive actions, the scrim, shadows, the names of the new tokens, and reading
  a dimension, a shadow or a text style in an app. They include the two rules DTCG has no property
  for: capitals and tabular figures.

### Changed

- `border.default` points to `gray.700` in dark mode, instead of `gray.800`, which is also
  `background.surface-highlighted`: a border on a hovered row was invisible. Every default border is
  lighter in dark mode; light mode does not change.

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

[Unreleased]: https://github.com/osakard/osakard-design-system-foundation/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.3.0
[0.2.0]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.2.0
[0.1.0]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.1.0
[0.0.1]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.0.1
