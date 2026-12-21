# Naming

A token's name is its dot path in the token files: `color.yellow.300`. The validator enforces the
rules marked **checked**.

## Rules

- **Checked.** Every segment is lowercase kebab-case (`new-feature`) or a scale step (`300`).
- **Checked.** A colour scale has exactly eleven steps, `50` to `950`, each darker than the one before.
- Names are in English.
- A name never carries a value (`gold-ffde59`), a platform (`ios-`, `css-`) or a unit (`-px`).
- Primitives are named after what they are: a hue and a step (`color.lilac.500`), or a step
  (`shadow.100`).
- Semantic tokens are named after what they do: a family and a role (`content.primary`), never
  after their colour (`content.black`).
- A state is a suffix of the role it changes (`accent-hover`, `accent-pressed`), never a group
  under it: `background.accent` already holds a value.

## Semantic paths

`<family>.<role>`, the same in light and dark modes.

| Family       | Holds                                | Roles                                                                                                                                                                                            |
| ------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `background` | Fills                                | `page`, `surface`, `surface-highlighted`, `scrim`, `accent`, `accent-hover`, `accent-pressed`, `destructive`, `destructive-hover`, `destructive-pressed`, `success`, `warning`, `danger`, `info` |
| `content`    | Text and icons                       | `primary`, `secondary`, `on-accent`, `on-destructive`, `success`, `warning`, `danger`, `info`                                                                                                    |
| `border`     | Borders, dividers and the focus ring | `default`, `strong`, `focus`, `focus-inner`                                                                                                                                                      |
| `shadow`     | Shadows that lift an element         | `low`, `high`                                                                                                                                                                                    |

The README says what each one is for and the primitive it points to:
[colours](../README.md#semantic-colours) and [shadows](../README.md#semantic-shadows).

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

## Why lilac

The OSAKARD brand calls its violet lilac, so the hue keeps that name in the tokens and in the docs.
