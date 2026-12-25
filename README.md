# Osakard Studio design system foundation

[![CI](https://github.com/osakard/osakard-design-system-foundation/actions/workflows/ci.yml/badge.svg)](https://github.com/osakard/osakard-design-system-foundation/actions/workflows/ci.yml)
[![Preview](https://github.com/osakard/osakard-design-system-foundation/actions/workflows/pages.yml/badge.svg)](https://osakard.github.io/osakard-design-system-foundation/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The design tokens every Osakard Studio app shares, as platform-agnostic JSON in the
[Design Tokens Community Group](https://www.designtokens.org/) 2025.10 format.

OSAKARD is a French trading card shop, and Osakard Studio builds its apps. The web and iOS apps
(the first one will be Osakard Pricing) each pull a version of this repository and turn it into
their own code. One source of truth, any number of platforms.

It holds colours, shadows, spacing, corners, sizes, border widths and typography: primitives, and
semantic tokens in light and dark modes. Motion comes next (see [Roadmap](#roadmap)).

**[See the preview](https://osakard.github.io/osakard-design-system-foundation/)**: the semantic
tokens in both modes, then every primitive: each colour with its OKLCH value and its text contrast,
or its opacity when it is translucent, each shadow on the surfaces of both modes, each space,
radius, size and stroke as it measures, and the values that make up the text styles.

## Principles

- **Two layers.** Primitives are raw values (`color.yellow.300`, `space.400`). Semantic tokens give
  them a role (`content.primary`, `padding.medium`) and always point to a primitive. Components read
  semantic tokens only; there are no component tokens.
- **Modes change references, never names.** Light and dark modes point the same semantic tokens to
  other primitives, so no component changes from one mode to the other. Colours and shadows change;
  padding, spacing, corners, sizes, border widths and text styles point to the same primitives in
  both modes.
- **Platform-agnostic.** No transformer, no CSS, no Swift here. Each app owns the transformer that
  fits it ([why](docs/consuming.md#why-transformers-live-in-the-apps)).
- **Validated.** Every token file is checked against the official DTCG schema and the rules of this
  repository, on every pull request.
- **Perceptual colour.** Colours are written in OKLCH, with an exact hex fallback. Each scale is
  built around its brand anchor, so the same step is not equally light across hues: the text colour
  a step takes is in [colour usage](docs/color-usage.md#text-on-a-colour).

## Semantic colours

What an app uses. Each token has one name and one role in both modes; the light and dark columns
give the primitive it points to, without its `color.` prefix.

### `background`

| Token                            | Light               | Dark                | Use                                                                                       |
| -------------------------------- | ------------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| `background.page`                | `gray.50`           | `gray.950`          | Background of the whole screen.                                                           |
| `background.surface`             | `white`             | `gray.900`          | Cards, sheets and panels on the page.                                                     |
| `background.surface-highlighted` | `gray.100`          | `gray.800`          | A tappable row, card or secondary button on background.surface, while hovered or pressed. |
| `background.scrim`               | `black-translucent` | `black-translucent` | The veil that dims the screen behind a modal sheet or dialog.                             |
| `background.accent`              | `yellow.300`        | `yellow.300`        | OSAKARD gold: the primary call to action, a price, a gain. Takes content.on-accent.       |
| `background.accent-hover`        | `yellow.400`        | `yellow.400`        | The gold call to action under a pointer. Takes content.on-accent.                         |
| `background.accent-pressed`      | `yellow.500`        | `yellow.500`        | The gold call to action while pressed. Takes content.on-accent.                           |
| `background.destructive`         | `red.600`           | `red.600`           | Fill of a destructive action, such as a Delete button. Takes content.on-destructive.      |
| `background.destructive-hover`   | `red.700`           | `red.700`           | The destructive action under a pointer. Takes content.on-destructive.                     |
| `background.destructive-pressed` | `red.800`           | `red.800`           | The destructive action while pressed. Takes content.on-destructive.                       |
| `background.success`             | `green.100`         | `green.950`         | Subtle fill of a message about success.                                                   |
| `background.warning`             | `orange.100`        | `orange.950`        | Subtle fill of a message about a warning.                                                 |
| `background.danger`              | `red.100`           | `red.950`           | Subtle fill of a message about danger or an error.                                        |
| `background.info`                | `lilac.100`         | `lilac.950`         | Subtle fill of a message about information.                                               |

### `content`

| Token                    | Light        | Dark         | Use                                                                        |
| ------------------------ | ------------ | ------------ | -------------------------------------------------------------------------- |
| `content.primary`        | `gray.950`   | `gray.50`    | Main text and icons.                                                       |
| `content.secondary`      | `gray.600`   | `gray.400`   | Supporting text and icons: captions, hints, metadata.                      |
| `content.on-accent`      | `gray.950`   | `gray.950`   | Text and icons on background.accent and its hover and pressed states.      |
| `content.on-destructive` | `white`      | `white`      | Text and icons on background.destructive and its hover and pressed states. |
| `content.success`        | `green.700`  | `green.400`  | Text and icons that report a success.                                      |
| `content.warning`        | `orange.700` | `orange.400` | Text and icons that warn.                                                  |
| `content.danger`         | `red.600`    | `red.400`    | Text and icons for an error or a destructive action.                       |
| `content.info`           | `lilac.600`  | `lilac.300`  | Text and icons that inform, and links.                                     |

### `border`

| Token                | Light        | Dark         | Use                                                                                                                                                 |
| -------------------- | ------------ | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `border.default`     | `gray.200`   | `gray.700`   | Decorative borders and dividers.                                                                                                                    |
| `border.strong`      | `gray.500`   | `gray.500`   | Borders that carry meaning, such as the edge of a field: 3:1 at least.                                                                              |
| `border.focus`       | `yellow.300` | `yellow.300` | Keyboard focus ring: the outer, gold band. Always drawn with border.focus-inner.                                                                    |
| `border.focus-inner` | `gray.950`   | `gray.950`   | Keyboard focus ring: the inner, dark band, between the control and the gold. It keeps the ring visible on a light surface and around a gold button. |

Text on its background, `border.strong` on the neutral backgrounds and the two bands of the focus
ring are checked for contrast in both modes on every pull request (WCAG 2.1 AA).
[Colour usage](docs/color-usage.md) covers the states, the focus ring, destructive actions and the
scrim.

## Semantic shadows

The shadow that lifts an element above the page. A raised element is `background.surface` plus its
shadow. The light and dark columns give the shadow primitive each token points to.

| Token         | Light        | Dark         | Use                                                       |
| ------------- | ------------ | ------------ | --------------------------------------------------------- |
| `shadow.low`  | `shadow.100` | `shadow.300` | Slightly raised: a hovered card, a menu, a sticky header. |
| `shadow.high` | `shadow.200` | `shadow.400` | Far above the page: a modal, a sheet.                     |

In dark mode the surface is lighter than the page and the shadow stronger: a faint shadow does not
show on `gray.950`, so the lighter surface and the stronger shadow lift the element together.
[Colour usage](docs/color-usage.md#shadows) says when to use each size.

## Spacing and corners

What an app uses for space and corners, named by size. Each token points to the same primitive in
both modes. A value is in px, a CSS pixel on the web and a point on Apple platforms
([reading a dimension](docs/consuming.md#reading-the-token-files)).

### `padding`

Space inside an element, between its edge and its content. A padding token applies to all four
sides or to one axis, and a component may combine two of them, one per axis: a medium
button or field takes `padding.small` top and bottom (8 px) and `padding.medium` left and right
(16 px).

| Token            | Points to   | Use                                                                                       |
| ---------------- | ----------- | ----------------------------------------------------------------------------------------- |
| `padding.small`  | `space.200` | All sides of badges, chips and compact rows; top and bottom of medium buttons and fields. |
| `padding.medium` | `space.400` | All sides of cards; left and right of buttons and fields.                                 |
| `padding.large`  | `space.600` | All sides of modals and sheets, and the edges of a page.                                  |

### `spacing`

Space between elements. A margin between two elements is a spacing token.

| Token             | Points to   | Use                                                   |
| ----------------- | ----------- | ----------------------------------------------------- |
| `spacing.x-small` | `space.100` | Between an icon and its label.                        |
| `spacing.small`   | `space.200` | Between items on one line.                            |
| `spacing.medium`  | `space.400` | Between the fields of a form and the cards of a grid. |
| `spacing.large`   | `space.800` | Between two sections.                                 |

### `corner`

Corner radius of an element.

| Token           | Points to     | Use                       |
| --------------- | ------------- | ------------------------- |
| `corner.small`  | `radius.100`  | Badges and tags.          |
| `corner.medium` | `radius.200`  | Buttons and fields.       |
| `corner.large`  | `radius.400`  | Cards, modals and sheets. |
| `corner.full`   | `radius.full` | Pills and avatars.        |

## Sizes

How large an element is, named by size. Each token points to the same primitive in both modes.

### `control-height`

The smallest height of a control: a minimum, so that the control grows when the reader enlarges the
text. The text is centred in it. A medium control has room for `padding.small` top and bottom; a
small one takes no padding there, since its text and 8 px on each side would be taller than 28 px.
Both are heights drawn on screen, not touch targets: on a touch screen, the app makes the area that
responds larger than the control.

| Token                   | Points to   | Use                                                                                    |
| ----------------------- | ----------- | -------------------------------------------------------------------------------------- |
| `control-height.small`  | `size.700`  | Smallest height of a compact button, in a row or a toolbar. No padding top and bottom. |
| `control-height.medium` | `size.1000` | Smallest height of a button or a field, by default.                                    |

### `icon-size`

The width and the height of an icon.

| Token             | Points to  | Use                                      |
| ----------------- | ---------- | ---------------------------------------- |
| `icon-size.small` | `size.400` | Icons beside text, in a button or a row. |

## Border widths

How wide a border is, named by weight. Its colour is a [`border`](#border) token: the root `border`
holds colours, `border-width` holds widths. Each token points to the same primitive in both modes.

| Token                | Points to   | Use                                                                |
| -------------------- | ----------- | ------------------------------------------------------------------ |
| `border-width.thin`  | `stroke.25` | Fields, cards and dividers.                                        |
| `border-width.thick` | `stroke.50` | Each band of the focus ring, and the border of a selected element. |

## Typography

The text styles an app uses, named by role. Each style sets five properties, and each property points
to a primitive: the columns give its step, `font-size` `1200` being `font-size.1200`. The styles are
the same in both modes; the colour of a text is a [`content`](#content) token.

| Token                            | `font-family`      | `font-weight` | `font-size` | `line-height` | `letter-spacing` | Size / line, px | Use                                                                                           |
| -------------------------------- | ------------------ | ------------- | ----------- | ------------- | ---------------- | --------------- | --------------------------------------------------------------------------------------------- |
| `typography.display`             | `barlow-condensed` | `semi-bold`   | `1200`      | `125`         | `normal`         | 48 / 60         | The one title that leads a screen.                                                            |
| `typography.heading.large`       | `barlow-condensed` | `semi-bold`   | `800`       | `125`         | `normal`         | 32 / 40         | Title of a page.                                                                              |
| `typography.heading.medium`      | `barlow-condensed` | `semi-bold`   | `600`       | `125`         | `normal`         | 24 / 30         | Title of a section or a modal.                                                                |
| `typography.heading.small`       | `barlow-condensed` | `semi-bold`   | `500`       | `125`         | `normal`         | 20 / 25         | Title of a card.                                                                              |
| `typography.label.large`         | `barlow-condensed` | `semi-bold`   | `400`       | `125`         | `wide`           | 16 / 20         | Buttons and tabs.                                                                             |
| `typography.label.small`         | `barlow-condensed` | `semi-bold`   | `350`       | `125`         | `wide`           | 14 / 17.5       | Table headers, field labels and badges.                                                       |
| `typography.body.x-large`        | `inter`            | `regular`     | `500`       | `125`         | `normal`         | 20 / 25         | A name or a figure shown large, in its own letter case, that does not lead its block.         |
| `typography.body.x-large-strong` | `inter`            | `semi-bold`   | `500`       | `125`         | `normal`         | 20 / 25         | Large text that leads its block, in its own letter case: the name of a trading card, a price. |
| `typography.body.large`          | `inter`            | `regular`     | `400`       | `150`         | `normal`         | 16 / 24         | Text to read at length.                                                                       |
| `typography.body.medium`         | `inter`            | `regular`     | `350`       | `150`         | `normal`         | 14 / 21         | Default text: table cells, fields and messages.                                               |
| `typography.body.medium-strong`  | `inter`            | `semi-bold`   | `350`       | `150`         | `normal`         | 14 / 21         | Body text that leads its row: a card name, the price that decides.                            |
| `typography.caption`             | `inter`            | `regular`     | `300`       | `150`         | `normal`         | 12 / 18         | Captions, dates, help under a field and table notes.                                          |

Barlow Condensed is always set in capitals, and Inter never is. A price, a quantity or a percentage
takes tabular figures, so that its digits line up in a column. DTCG has no property for either: they
are rules each app applies ([reading a text style](docs/consuming.md#reading-a-text-style)).

## Colour primitives

`color.black` is `#000000` and `color.white` is `#ffffff`. `color.black-translucent` is `#000000`
with an `alpha` of 0.5: black at 50% opacity, for the scrim. The six scales, each built around its
anchor:

| Step  | `color.gray` | `color.yellow` | `color.orange` | `color.red` | `color.green` | `color.lilac` |
| ----- | ------------ | -------------- | -------------- | ----------- | ------------- | ------------- |
| `50`  | `#f9f9f9`    | `#fffae8`      | `#fff9f5`      | `#fff8f8`   | `#f0fff2`     | `#f7f5ff`     |
| `100` | `#f0f0f0`    | `#fff5d0`      | `#ffefe6`      | `#ffe9e7`   | `#d8fcdd`     | `#efe6ff`     |
| `200` | `#e6e6e6`    | `#ffeca2`      | `#ffdcca`      | `#ffcec9`   | `#baf0c3`     | `#dcd4ff`     |
| `300` | `#d4d4d4`    | `#ffde59`      | `#ffc3a3`      | `#ffa7a1`   | `#95dfa4`     | `#c3b5ff`     |
| `400` | `#a4a4a4`    | `#e7bf3b`      | `#ffa371`      | `#ff726e`   | `#67cb80`     | `#a88bff`     |
| `500` | `#747474`    | `#cda01e`      | `#ff7a1a`      | `#ee2f3b`   | `#22b357`     | `#8c52ff`     |
| `600` | `#555555`    | `#b38400`      | `#db6000`      | `#d1122a`   | `#009844`     | `#793ee3`     |
| `700` | `#404040`    | `#966900`      | `#b44a00`      | `#b1001e`   | `#007c36`     | `#652ec3`     |
| `800` | `#262626`    | `#795000`      | `#8e3600`      | `#8f0016`   | `#006129`     | `#5220a2`     |
| `900` | `#171717`    | `#5c3900`      | `#692400`      | `#6e000f`   | `#00481d`     | `#3f1481`     |
| `950` | `#0a0a0a`    | `#402400`      | `#461300`      | `#4f0008`   | `#003011`     | `#2d0b5f`     |

Anchors: `gray.50` and `gray.200`, `yellow.300` (the OSAKARD gold), `orange.500`, `red.500`,
`green.500` and `lilac.500` (the OSAKARD lilac).

## Shadow primitives

Four steps, numbered from the smallest and faintest to the largest and strongest: `shadow.100` and
`shadow.200` are a small and a large shadow for light mode, `shadow.300` and `shadow.400` the same
shadows with darker layers for dark mode. A shadow is a list of layers drawn together; each layer
below gives its x and y offsets, blur and spread in px, then its colour and opacity.

| Token        | Layers                                       | Description                                                                                                              |
| ------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `shadow.100` | `0 1 3 0` black 10%, `0 1 2 0` black 6%      | A small, faint shadow, close to the page, for light mode.                                                                |
| `shadow.200` | `0 12 24 -4` black 16%, `0 4 8 -2` black 10% | A large, faint shadow, far above the page, for light mode.                                                               |
| `shadow.300` | `0 1 3 0` black 40%, `0 1 2 0` black 30%     | A small, strong shadow: shadow.100 with darker layers, for dark mode, since a faint shadow does not show on a dark page. |
| `shadow.400` | `0 12 24 -4` black 50%, `0 4 8 -2` black 40% | A large, strong shadow: shadow.200 with darker layers, for dark mode, since a faint shadow does not show on a dark page. |

## Space and radius primitives

Two scales numbered like the colour steps: step 100 is 4 px, and step N is N / 100 × 4 px
([why](docs/naming.md#why-numbered-primitives-and-named-sizes)). Padding and spacing tokens point
to `space`, corner tokens to `radius`: apps read the semantic tokens, not these primitives. A margin
between two elements is a spacing token. `radius.full` is large enough to round any element fully.

| Token        | Value |
| ------------ | ----- |
| `space.0`    | 0 px  |
| `space.100`  | 4 px  |
| `space.200`  | 8 px  |
| `space.300`  | 12 px |
| `space.400`  | 16 px |
| `space.600`  | 24 px |
| `space.800`  | 32 px |
| `space.1200` | 48 px |
| `space.1600` | 64 px |

| Token         | Value   |
| ------------- | ------- |
| `radius.100`  | 4 px    |
| `radius.200`  | 8 px    |
| `radius.400`  | 16 px   |
| `radius.full` | 9999 px |

## Size primitives

The size of an element, numbered on the same rule as space and radius: step N is N / 100 × 4 px, so
`size.400` is 16 px. Control-height and icon-size tokens point to `size`
([why](docs/naming.md#why-size-control-height-and-icon-size)).

| Token       | Value |
| ----------- | ----- |
| `size.400`  | 16 px |
| `size.700`  | 28 px |
| `size.1000` | 40 px |

## Stroke primitives

The width of a line, numbered on the same rule as space, radius and size: step N is N / 100 × 4 px, so
`stroke.25` is 1 px. Border-width tokens point to `stroke`
([why](docs/naming.md#why-stroke-and-border-width)).

| Token       | Value |
| ----------- | ----- |
| `stroke.25` | 1 px  |
| `stroke.50` | 2 px  |

## Typography primitives

Text sizes follow the same rule as space, radius, size and stroke: step N is N / 100 × 4 px, so
`font-size.350` is 14 px. A line-height step is a ratio of the text size: step N is N / 100. Families,
weights and letter spacing are named with words ([why](docs/naming.md#why-words-and-steps-in-typography)).

| Token                          | Value                                      |
| ------------------------------ | ------------------------------------------ |
| `font-family.barlow-condensed` | Barlow Condensed, Arial Narrow, sans-serif |
| `font-family.inter`            | Inter, system-ui, sans-serif               |
| `font-weight.regular`          | 400                                        |
| `font-weight.semi-bold`        | 600                                        |
| `font-size.300`                | 12 px                                      |
| `font-size.350`                | 14 px                                      |
| `font-size.400`                | 16 px                                      |
| `font-size.500`                | 20 px                                      |
| `font-size.600`                | 24 px                                      |
| `font-size.800`                | 32 px                                      |
| `font-size.1200`               | 48 px                                      |
| `line-height.125`              | 1.25                                       |
| `line-height.150`              | 1.5                                        |
| `letter-spacing.normal`        | 0 px                                       |
| `letter-spacing.wide`          | 0.5 px                                     |

## Getting started

```sh
npm ci
npm run check
```

Node.js 24 runs the TypeScript sources directly: there is no build step. The commands are listed
in [CONTRIBUTING.md](CONTRIBUTING.md#setup).

`npm run preview` builds the [preview](https://osakard.github.io/osakard-design-system-foundation/)
into `dist/index.html`; the Preview workflow publishes it on GitHub Pages on every push to `main`.

## Repository layout

```text
tokens/
  primitives/            Raw values: colours, shadows, space, radius, size, stroke, typography
  semantic/              Roles pointing to primitives, one folder per mode
  osakard.resolver.json  Which files make up each mode
src/                     Token loading and dimensions, colour maths, shadow and typography values,
                         validation rules
scripts/                 validate, build-preview, update-schema
tests/                   Rule, colour, token loading and docs tests (node:test)
schemas/dtcg/            Official DTCG 2025.10 JSON Schema, vendored
docs/                    Guidelines
```

## Guidelines

- [Naming](docs/naming.md)
- [Adding a token](docs/adding-a-token.md)
- [Using the foundation in an app](docs/consuming.md)
- [Colour usage](docs/color-usage.md)

## Roadmap

Motion tokens, touch targets and more icon sizes, each when an app needs them.

## Versions

Releases are git tags (`v0.2.0`). The [changelog](CHANGELOG.md) lists every change, and
[docs/consuming.md](docs/consuming.md#versions) says what makes a version major, minor or patch.

## License

The code and token files are under the [MIT License](LICENSE). The OSAKARD and Osakard Studio names
and logos are not covered by it.
