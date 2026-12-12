# Colour usage

## Apps use semantic tokens

App code never names a primitive. It names a semantic token (`content.primary`), and the app's
transformer resolves that token to the primitive it points to. Light and dark modes point the same
semantic tokens to other primitives, so no component changes from one mode to the other.

Version 0.0.x ships the primitives only. Until the semantic tokens land, the roles below say which
primitive each one will point to.

## Brand accents

- **Gold** (`yellow.300`) marks what matters most: the primary call to action, a price, a gain for
  the customer. It is a fill, never text or an icon on a light surface (1.3:1). It is an accent,
  never the dominant colour of a screen.
- **Lilac** (`lilac.500`) is the secondary accent and the colour of information. As text on a light
  surface it needs step 600; `lilac.500` there is for borders and large text only.

Status colours: green for success, orange for warning, red for danger, lilac for information.
Yellow is the brand accent and never means warning.

## Text on a colour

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
for normal text and passes only for large text (24 px, or 18.66 px bold). For white text on a red
or lilac button, use step 600. `gray.500` takes white text only: black on it gives 4.49:1.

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
