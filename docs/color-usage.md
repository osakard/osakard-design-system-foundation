# Colour usage

## Apps use semantic tokens

App code never names a primitive. It names a semantic token (`content.primary`), and the app's
transformer resolves that token to the primitive it points to. Light and dark modes point the same
semantic tokens to other primitives, so no component changes from one mode to the other.

## Brand accents

- **Gold** (`yellow.300`) marks what matters most: the primary call to action, a price, a gain for
  the customer. It is a fill, never text or an icon on a light surface (1.3:1). It is an accent,
  never the dominant colour of a screen. It is also the outer band of the [focus ring](#focus).
- **Lilac** (`lilac.500`) is the secondary accent and the colour of information. As text on a light
  surface it needs step 600 (`content.info`); `lilac.500` there is for borders and large text only.

Status colours: green for success, orange for warning, red for danger, lilac for information.
Yellow is the brand accent and never means warning.

The status fills are subtle, and warning and danger stay close to each other: a message always
carries a word or an icon, never its colour alone.

## States

| Element                                    | Rest                 | Hover                            | Pressed                          |
| ------------------------------------------ | -------------------- | -------------------------------- | -------------------------------- |
| Gold call to action                        | `background.accent`  | `background.accent-hover`        | `background.accent-pressed`      |
| Row, card or secondary button on a surface | `background.surface` | `background.surface-highlighted` | `background.surface-highlighted` |

- Only what can be tapped takes a state: a price on gold keeps `background.accent`.
- Gold darkens in both modes, because it is a light colour with dark text on it.
- Neutral fills have one state: one more step of gray would take status text below 4.5:1.
- Hover needs a pointer. A touch screen goes from rest to pressed.
- A disabled control has no token: the whole control goes to 40% opacity.

## Focus

The keyboard focus ring is two bands drawn outside the control, in this order:

1. `border.focus-inner`, dark, 2 units wide, against the control.
2. `border.focus`, gold, 2 units wide, around it.

A unit is a CSS pixel on the web and a point on Apple platforms. The dark band carries the ring on
a light surface, where gold alone gives 1.3:1, and separates it from a gold button. The gold band
carries it on a dark surface. The bands are 14.9:1 apart, so one of them always reaches 3:1 on a
solid background. Never swap them, and never draw one without the other.

An app that keeps the focus effect of its platform, as SwiftUI does by default, uses neither token.

## Text on a colour

This section and the next one help choose the primitive a semantic token points to; apps keep using
the semantic tokens.

Every step reaches WCAG 2.1 AA (4.5:1) with black or white text. The switch happens here:

| Scale    | Black text up to | White text from |
| -------- | ---------------- | --------------- |
| `gray`   | 400              | 500             |
| `yellow` | 600              | 700             |
| `orange` | 600              | 700             |
| `red`    | 500              | 600             |
| `green`  | 600              | 700             |
| `lilac`  | 500              | 600             |

So the bright anchors take black text: white on `lilac.500` (4.4:1) or `red.500` (4.1:1) fails AA
for normal text and passes only for large text (24 px, or 18.66 px bold). A semantic
token for a red or lilac fill with white text would point to step 600. `gray.500` takes white text only: black on it gives 4.49:1.

## A colour as text

Coloured text on the light page background (`gray.50`) and on the dark one (`gray.950`) reaches AA
from these steps:

| Scale    | On `gray.50`, from | On `gray.950`, up to |
| -------- | ------------------ | -------------------- |
| `gray`   | 600                | 400                  |
| `yellow` | 700                | 600                  |
| `orange` | 700                | 600                  |
| `red`    | 600                | 500                  |
| `green`  | 700                | 600                  |
| `lilac`  | 600                | 400                  |

Borders and icons that carry meaning need 3:1 against what surrounds them (WCAG 2.1, 1.4.11).

Both tables are checked against the tokens by the test suite.
