# Changelog

Every notable change of the foundation. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/), read for tokens as
[docs/consuming.md](docs/consuming.md#versions) explains.

## [Unreleased]

### Added

- Semantic colour tokens for a destructive action: `background.destructive`, with hover and pressed
  states, and `content.on-destructive`. `danger` stays the status of a message.
- A semantic colour token for the veil behind a modal, `background.scrim`.
- A translucent primitive, `color.black-translucent`: black at 50% opacity, for the scrim.
- Contrast checks for the new text pairs, and a refusal of any contrast pair on a translucent colour,
  whose contrast depends on what lies under it.
- The scrim in the preview, over a pattern, and the new text tokens on the fill they are made for.
- Guidelines for destructive actions and the scrim.
- Shadow primitives in four steps, each in two layers of translucent black: `shadow.100` and
  `shadow.200`, a small and a large shadow for light mode, and `shadow.300` and `shadow.400`, the
  same shadows with darker layers for dark mode.
- Semantic shadow tokens, `shadow.low` and `shadow.high`, pointing to the faint shadows in light
  mode and to the strong ones in dark mode.
- A `shadow` rule: every colour in a shadow follows the colour rules, every dimension is in px, and
  no blur is negative. The `color` rule also holds alpha between 0 and 1.
- Semantic shadows in the preview, on a surface card over the page of each mode, and the shadow
  primitives in both modes.
- Guidelines for shadows and for reading a shadow, and the semantic shadows and shadow primitives
  listed in the README, with tests that keep the lists in line with the token files.
- Space and radius primitives, numbered like the colour steps: `space.0` to `space.1600` and
  `radius.100` to `radius.400`, where step 100 is 4 px, plus `radius.full`. DTCG dimensions in px.
- Semantic tokens for space and corners, named by size: `padding` (inside an element), `spacing`
  (between elements) and `corner`, pointing to the same primitives in light and dark modes.
- Validation that every dimension is in px and never negative, that each space and radius step
  holds its value, that a padding, spacing or corner token does not change with the mode, and that
  no scale step starts with a zero (`50`, not `050`).
- Padding, spacing, corners and their primitives in the README and in the preview, with tests that
  keep the README and the naming guide in line with the token files.
- Guidelines for space, radius and size names, and for reading a dimension in an app.
- Stroke primitives on the same 4 px rule as space and radius: `stroke.25` (1 px) and `stroke.50`
  (2 px). The `dimension` rule checks that each stroke step holds its value.
- Semantic border widths, named by weight: `border-width.thin`, for fields, cards and dividers, and
  `border-width.thick`, for each band of the focus ring and a selected element, pointing to the
  same primitives in light and dark modes. `border` stays the root of border colours.
- Border widths and stroke primitives in the README and in the preview, with tests that keep the
  README and the naming guide in line with the token files, and guidelines for their names. The
  focus ring guidelines name `border-width.thick` for the width of each band.
- Typography primitives: `font-family`, Barlow Condensed and Inter with their fallbacks,
  `font-weight`, `font-size`, on the same 4 px rule as space, `line-height`, as ratios, and
  `letter-spacing`.
- Ten semantic text styles, the same in light and dark modes: `typography.display`, three headings,
  two labels, three body styles and `typography.caption`. Each property points to its own primitive.
  `typography.body.medium-strong` is `typography.body.medium` in semi-bold, for the text that leads
  its row.
- A `typography` rule: a text style holds the five DTCG properties and no other, and a line-height
  step holds its ratio. The `layers` rule follows the reference of each property, the `dimension`
  rule checks font-size steps, and the `modes` rule lets only colours and shadows change with the
  mode.
- Text styles and typography primitives in the README and in the preview, with tests that keep the
  README and the naming guide in line with the token files.
- Guidelines for typography names and for reading a text style, with the rules DTCG has no property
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

[Unreleased]: https://github.com/osakard/osakard-design-system-foundation/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.1.0
[0.0.1]: https://github.com/osakard/osakard-design-system-foundation/releases/tag/v0.0.1
