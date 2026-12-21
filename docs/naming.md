# Naming

A token's name is its dot path in the token files: `color.yellow.300`. The validator enforces the
rules marked **checked**.

## Rules

- **Checked.** Every segment is lowercase kebab-case (`new-feature`) or a scale step (`300`),
  without a leading zero (`50`, not `050`).
- **Checked.** A colour scale has exactly eleven steps, `50` to `950`, each darker than the one before.
- **Checked.** A space, radius or stroke step holds its value: step 100 is 4 px, and step N is
  N / 100 × 4 px (`space.400` is 16 px, `stroke.25` is 1 px).
- Names are in English.
- A name never carries a value (`gold-ffde59`, `space-16`), a platform (`ios-`, `css-`) or a unit
  (`-px`).
- Primitives are named after what they are: a hue and a step (`color.lilac.500`), or a scale and a
  step (`space.400`, `radius.200`, `stroke.25`, `shadow.100`).
- Semantic tokens are named after what they do: a family and a role (`content.primary`), never
  after their colour (`content.black`). Padding, spacing and corners take a size as their role,
  from `x-small` to `large`, plus `full` for a corner (`padding.medium`, `corner.full`). Border
  widths take a weight, `thin` or `thick` (`border-width.thin`).
- A state is a suffix of the role it changes (`accent-hover`, `accent-pressed`), never a group
  under it: `background.accent` already holds a value.

## Semantic paths

`<family>.<role>`, the same in light and dark modes.

| Family         | Holds                                                    | Roles                                                                                                                                                                                            |
| -------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `background`   | Fills                                                    | `page`, `surface`, `surface-highlighted`, `scrim`, `accent`, `accent-hover`, `accent-pressed`, `destructive`, `destructive-hover`, `destructive-pressed`, `success`, `warning`, `danger`, `info` |
| `content`      | Text and icons                                           | `primary`, `secondary`, `on-accent`, `on-destructive`, `success`, `warning`, `danger`, `info`                                                                                                    |
| `border`       | Borders, dividers and the focus ring                     | `default`, `strong`, `focus`, `focus-inner`                                                                                                                                                      |
| `shadow`       | Shadows that lift an element                             | `low`, `high`                                                                                                                                                                                    |
| `padding`      | Space inside an element                                  | `small`, `medium`, `large`                                                                                                                                                                       |
| `spacing`      | Space between elements                                   | `x-small`, `small`, `medium`, `large`                                                                                                                                                            |
| `corner`       | Corner radius of an element                              | `small`, `medium`, `large`, `full`                                                                                                                                                               |
| `border-width` | Width of a border, a divider or a band of the focus ring | `thin`, `thick`                                                                                                                                                                                  |

The README says what each one is for and the primitive it points to:
[colours](../README.md#semantic-colours), [shadows](../README.md#semantic-shadows),
[spacing and corners](../README.md#spacing-and-corners) and
[border widths](../README.md#border-widths).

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

`space.<step>`, `radius.<step>` and `stroke.<step>`. Every step is a number, except `full`, the one
named step of `radius`.

| Scale    | Steps                                                         |
| -------- | ------------------------------------------------------------- |
| `space`  | `0`, `100`, `200`, `300`, `400`, `600`, `800`, `1200`, `1600` |
| `radius` | `100`, `200`, `400`, `full`                                   |
| `stroke` | `25`, `50`                                                    |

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

Primitives are numbered and semantic tokens are named by size, the way a colour step such as
`yellow.300` gets a role such as `background.accent`.

- **A primitive is a step of a scale.** Most layouts on the web and on Apple platforms are built on
  a 4 px grid, so step 100 is 4 px and step N is N / 100 × 4 px: `space.400` is 16 px, and the
  validator checks it. Steps in hundreds leave room between them, the way the colour steps do:
  `space.50` (2 px) or `space.500` (20 px) can join the scale later without renaming a token.
- **A semantic token is what a component reads.** `small`, `medium` and `large` say how much space
  or rounding a component takes, and a size can point to another step later without renaming it.
  Padding is the space inside an element: a padding token applies to all four sides or to one
  axis, so a button takes `padding.small` top and bottom (8 px) and `padding.medium` left and right
  (16 px). Spacing is the space between elements: a margin between two elements is a spacing token.
  A corner is the radius of an element's corners.
- **A name never carries its value.** `space.400` is a position on the scale, not 400 px nor 16 px,
  and `padding.medium` stays `padding.medium` whatever step it points to.

## Why stroke and border-width

The width of a line is a scale of its own, apart from `space`: a border is not the space around an
element, and 1 px and 2 px do not belong on a spacing scale. It is named `stroke`, the word design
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

## Why lilac

The OSAKARD brand calls its violet lilac, so the hue keeps that name in the tokens and in the docs.
