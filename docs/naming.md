# Naming

A token's name is its dot path in the token files: `color.yellow.300`. The validator enforces the
rules marked **checked**.

## Rules

- **Checked.** Every segment is lowercase kebab-case (`new-feature`) or a scale step (`300`),
  without a leading zero (`50`, not `050`).
- **Checked.** A colour scale has exactly eleven steps, `50` to `950`, each darker than the one before.
- **Checked.** A space, radius, size, stroke or font-size step holds its value: step 100 is 4 px, and
  step N is N / 100 × 4 px (`space.400` is 16 px, `stroke.25` is 1 px).
- **Checked.** A line-height step holds its ratio: step N is N / 100 (`line-height.150` is 1.5).
- Names are in English.
- A name never carries a value (`gold-ffde59`, `space-16`), a platform (`ios-`, `css-`) or a unit
  (`-px`).
- Primitives are named after what they are: a hue and a step (`color.lilac.500`), a scale and a
  step (`space.400`, `radius.200`, `size.700`, `stroke.25`, `shadow.100`), or a scale and a word
  (`font-family.inter`, `font-weight.semi-bold`).
- Semantic tokens are named after what they do: a family and a role (`content.primary`), never after
  their colour (`content.black`). Padding, spacing, corners, control heights and icon sizes take a
  size as their role, from `x-small` to `large`, plus `full` for a corner (`padding.medium`,
  `control-height.small`, `corner.full`). Border widths take a weight, `thin` or `thick`
  (`border-width.thin`). Typography takes the role of the text, then a size when the role has
  several (`typography.caption`, `typography.body.medium`), and `strong` as a suffix of the size for
  the same text with more weight (`typography.body.medium-strong`).
- A state is a suffix of the role it changes (`accent-hover`, `accent-pressed`), never a group
  under it: `background.accent` already holds a value.

## Semantic paths

`<family>.<role>`, the same in light and dark modes. A typography role may add a size:
`typography.<role>.<size>`, or `typography.<role>.<size>-strong`.

| Family           | Holds                                                    | Roles                                                                                                                                                                                            |
| ---------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `background`     | Fills                                                    | `page`, `surface`, `surface-highlighted`, `scrim`, `accent`, `accent-hover`, `accent-pressed`, `destructive`, `destructive-hover`, `destructive-pressed`, `success`, `warning`, `danger`, `info` |
| `content`        | Text and icons                                           | `primary`, `secondary`, `on-accent`, `on-destructive`, `success`, `warning`, `danger`, `info`                                                                                                    |
| `border`         | Borders, dividers and the focus ring                     | `default`, `strong`, `focus`, `focus-inner`                                                                                                                                                      |
| `shadow`         | Shadows that lift an element                             | `low`, `high`                                                                                                                                                                                    |
| `padding`        | Space inside an element                                  | `small`, `medium`, `large`                                                                                                                                                                       |
| `spacing`        | Space between elements                                   | `x-small`, `small`, `medium`, `large`                                                                                                                                                            |
| `corner`         | Corner radius of an element                              | `small`, `medium`, `large`, `full`                                                                                                                                                               |
| `control-height` | Smallest height of a control                             | `small`, `medium`                                                                                                                                                                                |
| `icon-size`      | Width and height of an icon                              | `small`                                                                                                                                                                                          |
| `border-width`   | Width of a border, a divider or a band of the focus ring | `thin`, `thick`                                                                                                                                                                                  |
| `typography`     | Text styles                                              | `display`, `heading.large`, `heading.medium`, `heading.small`, `label.large`, `label.small`, `body.x-large`, `body.x-large-strong`, `body.large`, `body.medium`, `body.medium-strong`, `caption` |

The README says what each one is for and the primitive it points to:
[colours](../README.md#semantic-colours), [shadows](../README.md#semantic-shadows),
[spacing and corners](../README.md#spacing-and-corners), [sizes](../README.md#sizes),
[border widths](../README.md#border-widths) and [typography](../README.md#typography).

`shadow` has two sizes, named after how far the element rises: `low` for an element slightly raised
over what it covers, `high` for one far above the page.

## Primitive paths

`color.<hue>.<step>`, plus the single tokens `color.black`, `color.white` and
`color.black-translucent`.

| Hue      | Steps              |
| -------- | ------------------ |
| `gray`   | 50 to 950, neutral |
| `yellow` | 50 to 950          |
| `orange` | 50 to 950          |
| `red`    | 50 to 950          |
| `green`  | 50 to 950          |
| `lilac`  | 50 to 950          |

`shadow.<step>`, from the smallest and faintest to the largest and strongest: `shadow.100` and
`shadow.200` for light mode, `shadow.300` and `shadow.400`, the same shadows with darker layers, for
dark mode.

Primitives and semantic tokens share the root `shadow`: a step (`shadow.100`) is a primitive, a
size (`shadow.low`) is a semantic token.

`<scale>.<step>` for everything else. A step is a number, except `full`, the one named step of
`radius`, and the words of `font-family`, `font-weight` and `letter-spacing`.

| Scale            | Steps                                                         |
| ---------------- | ------------------------------------------------------------- |
| `space`          | `0`, `100`, `200`, `300`, `400`, `600`, `800`, `1200`, `1600` |
| `radius`         | `100`, `200`, `400`, `full`                                   |
| `size`           | `400`, `700`, `1000`                                          |
| `stroke`         | `25`, `50`                                                    |
| `font-family`    | `barlow-condensed`, `inter`                                   |
| `font-weight`    | `regular`, `semi-bold`                                        |
| `font-size`      | `300`, `350`, `400`, `500`, `600`, `800`, `1200`              |
| `line-height`    | `125`, `150`                                                  |
| `letter-spacing` | `normal`, `wide`                                              |

## Why steps from 50 to 950

The scale is the one most designers and developers already know: 50 is almost white, 950 almost
black. Each hue is built around its brand anchor (`yellow.300`, `lilac.500`...), and its steps are
spaced on OKLCH lightness from there. So the same step is not equally light across hues:
`yellow.500` is much lighter than `lilac.500`. Check [colour usage](color-usage.md) before pairing
a step with text.

## Why destructive and danger

Both are red, but they do not name the same thing. `destructive` is an action: the button that
deletes, removes or cancels for good, a filled call to action with its hover and pressed states.
`danger` is a status: a message about danger or an error, with its subtle fill and its text. A
Delete button takes `background.destructive`; a message that warns of what it deletes takes
`background.danger`.

## Why numbered primitives and named sizes

Space and radius primitives are numbered, and the semantic tokens that point to them are named by
size, the way a colour step such as `yellow.300` gets a role such as `background.accent`. Some
typography primitives are named with words instead ([why](#why-words-and-steps-in-typography)).

- **A primitive is a step of a scale.** Most layouts on the web and on Apple platforms are built on
  a 4 px grid, so step 100 is 4 px and step N is N / 100 × 4 px: `space.400` is 16 px, and the
  validator checks it. Steps in hundreds leave room between them, the way the colour steps do:
  `space.50` (2 px) or `space.500` (20 px) can join the scale later without renaming a token.
- **A semantic token is what a component reads.** `small`, `medium` and `large` say how much space
  or rounding a component takes, and a size can point to another step later without renaming it.
  Padding is the space inside an element: a padding token applies to all four sides or to one
  axis, so a medium button takes `padding.small` top and bottom (8 px) and `padding.medium` left
  and right (16 px). Spacing is the space between elements: a margin between two elements is a
  spacing token. A corner is the radius of an element's corners.
- **A name never carries its value.** `space.400` is a position on the scale, not 400 px nor 16 px,
  and `padding.medium` stays `padding.medium` whatever step it points to.

## Why size, control-height and icon-size

How tall a button is and how large an icon is are not the space around them, so they have a scale of
their own, `size`, on the same 4 px rule: `space` can gain or lose a step without touching a button.

`control-height` and `icon-size` say which dimension they set, because an element has several. They
name a kind of element, not a component: `control` covers every element the reader acts on, a button
or a field, so that two controls side by side line up. A `button-height` would be a component token,
and this repository has none.

## Why stroke and border-width

The width of a line is a scale of its own, apart from `space`: a border is not the space around an
element, even though its steps follow the same 4 px rule. It is named `stroke`, the word design
tools use for the line drawn along the edge of a shape, so that it does not take the root `border`.

`border` already holds the colours of borders (`border.default`, `border.focus`), and a colour and
a width are two tokens a component reads side by side. The widths take their own root,
`border-width`, the name CSS gives the same property: `border-width.thin` never meets
`border.default` under one group, and `border.default` stays a colour.

## Why thin and thick

A border width is a weight, not a size: a component picks the line that fits its role, not one that
grows with it. `thin` (1 px) draws the edge of a field or a card and a divider. `thick` (2 px) marks
what needs to stand out: each band of the focus ring, the border of a selected element. Two weights
cover these roles; a weight can point to another stroke step later without renaming it.

## Why words and steps in typography

A text style mixes five values, and numbers for all of them would collide: in one style, 400 would be
a size of 16 px and a regular weight. So only the two true scales are numbered. `font-size` follows
the 4 px rule of the other dimensions, and `line-height` counts in hundredths of the text size.
Weights take the words DTCG gives them, `regular` and `semi-bold`. Letter spacing is `normal` or
`wide`: 0.5 px is no step of a 4 px scale. A family takes the name of its typeface.

Within a role, `x-large`, `large`, `medium` and `small` rank the styles; they are not sizes shared
by every role. `typography.label.small` and `typography.body.medium` are both 14 px: the smaller of
the two labels, and the default text.

`strong` is the same style with more weight, for the text that leads the others around it:
`typography.body.medium-strong` keeps the typeface, the size and the line height of
`typography.body.medium`. It says what the weight is for, not which weight it is, which is the job of
the primitive `font-weight.semi-bold`. It is a suffix, not a group, because `typography.body.medium`
already holds a value.

`typography.body.x-large` and `typography.heading.small` are both 20 px, but a heading is set in
capitals and a body style never is. Text that must keep its letter case, such as the card number
214a, takes the body style. The two `body.x-large` styles have the line height of a heading, 125,
since they set a name or a figure, not text to read at length.

The root is `typography` rather than `text`, so that nobody looks there for a text colour, which is a
`content` token.

## Why lilac

The OSAKARD brand calls its violet lilac, so the hue keeps that name in the tokens and in the docs.
