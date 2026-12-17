# Naming

A token's name is its dot path in the token files: `color.yellow.300`. The validator enforces the
rules marked **checked**.

## Rules

- **Checked.** Every segment is lowercase kebab-case (`new-feature`) or a scale step (`300`).
- **Checked.** A colour scale has exactly eleven steps, `50` to `950`, each darker than the one before.
- Names are in English.
- A name never carries a value (`gold-ffde59`), a platform (`ios-`, `css-`) or a unit (`-px`).
- Primitives are named after what they are: a hue and a step (`color.lilac.500`).
- Semantic tokens are named after what they do: a family and a role (`content.primary`), never
  after their colour (`content.black`).
- A state is a suffix of the role it changes (`accent-hover`, `accent-pressed`), never a group
  under it: `background.accent` already holds a value.

## Semantic paths

`<family>.<role>`, the same in light and dark modes.

| Family       | Holds                                | Roles                                                                                                                        |
| ------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `background` | Fills                                | `page`, `surface`, `surface-highlighted`, `accent`, `accent-hover`, `accent-pressed`, `success`, `warning`, `danger`, `info` |
| `content`    | Text and icons                       | `primary`, `secondary`, `on-accent`, `success`, `warning`, `danger`, `info`                                                  |
| `border`     | Borders, dividers and the focus ring | `default`, `strong`, `focus`, `focus-inner`                                                                                  |

The [README](../README.md#semantic-colours) says what each one is for and the primitive it points to.

## Primitive paths

`color.<hue>.<step>`, plus the single tokens `color.black` and `color.white`.

| Hue      | Steps              |
| -------- | ------------------ |
| `gray`   | 50 to 950, neutral |
| `yellow` | 50 to 950          |
| `orange` | 50 to 950          |
| `red`    | 50 to 950          |
| `green`  | 50 to 950          |
| `lilac`  | 50 to 950          |

## Why steps from 50 to 950

The scale is the one most designers and developers already know: 50 is almost white, 950 almost
black. Each hue is built around its brand anchor (`yellow.300`, `lilac.500`...), and its steps are
spaced on OKLCH lightness from there. So the same step is not equally light across hues:
`yellow.500` is much lighter than `lilac.500`. Check [colour usage](color-usage.md) before pairing
a step with text.

## Why lilac

The OSAKARD brand calls its violet lilac, so the hue keeps that name in the tokens and in the docs.
