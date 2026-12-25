# Adding a token

## Before adding one

- **Primitives are locked.** A new primitive is added only for a need no existing value covers.
  Look for a semantic token first, then for a primitive to point it to.
- **A semantic token always points to a primitive.** Never write a raw value in `tokens/semantic/`.

## Steps

1. Put the token in `tokens/primitives/` (raw values) or `tokens/semantic/` (references), in a
   file named `<topic>.tokens.json`, in the group it belongs to. The validator reads every
   `*.tokens.json` file in these folders, takes the layer and the mode from the folder, and refuses
   anything else there. Every token has a `$type`, its own or one set on a parent group.
2. Write a colour in OKLCH with its hex fallback, as the
   [DTCG Color Module 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-color-20251028/) defines it:

   ```json
   "300": {
     "$value": {
       "colorSpace": "oklch",
       "components": [0.9045, 0.1526, 95.16],
       "hex": "#ffde59"
     },
     "$description": "OSAKARD gold (#ffde59), anchor of the scale."
   }
   ```

   Lightness goes from 0 to 1, chroma from 0, hue in degrees. A gray has no hue: write `"none"`.
   If the hex is wrong or missing, `npm run validate` prints the one it expects. A translucent
   colour adds `"alpha"`; its hex stays the 6-digit opaque colour.

   A shadow is one layer, or an array of layers drawn together, as DTCG allows; the shadows here
   are arrays. Each layer holds a colour written as above, usually translucent, and its dimensions
   in px:

   ```json
   "100": {
     "$value": [
       {
         "color": { "colorSpace": "oklch", "components": [0, 0, "none"], "alpha": 0.1, "hex": "#000000" },
         "offsetX": { "value": 0, "unit": "px" },
         "offsetY": { "value": 1, "unit": "px" },
         "blur": { "value": 3, "unit": "px" },
         "spread": { "value": 0, "unit": "px" }
       }
     ]
   }
   ```

   Write a dimension (a space, a radius, a size, a stroke, a text size or a letter spacing) as a
   number and a unit, always `px`. A numeric step holds its value: step 100 is 4 px, and step N is
   N / 100 × 4 px.

   ```json
   "400": {
     "$value": { "value": 16, "unit": "px" }
   }
   ```

   A semantic token holds a curly-brace reference to a primitive instead:

   ```json
   "content": {
     "$type": "color",
     "primary": { "$value": "{color.gray.950}" }
   }
   ```

   A text style is the one semantic token with more than one reference: it holds five, one per
   property, each to its own scale. All five are required.

   ```json
   "caption": {
     "$value": {
       "fontFamily": "{font-family.inter}",
       "fontSize": "{font-size.300}",
       "fontWeight": "{font-weight.regular}",
       "letterSpacing": "{letter-spacing.normal}",
       "lineHeight": "{line-height.150}"
     }
   }
   ```

   Declare it in both modes, `tokens/semantic/light/` and `tokens/semantic/dark/`, under the same
   name. A colour or a shadow may point to another primitive in dark mode; a padding, a spacing, a
   corner, a control height, an icon size, a border width or a text style points to the same ones in
   both. A new file is also listed in `tokens/osakard.resolver.json`. Text, a fill that carries text
   or a border that carries meaning also needs its pairs in `CONTRAST_PAIRS`, in `src/rules.ts`:
   only the pairs listed there are checked.

3. Add a `$description` when the token needs one: where a colour primitive comes from (a brand
   anchor), what a semantic token is for. A scale explains its steps in its group's `$description`.
4. Run `npm run check`, then open `dist/index.html`, which it builds, to see the result.
5. Add the token to the tables of the [README](../README.md) and, for a semantic token or any
   primitive that is not a colour or a shadow, of [naming](naming.md): `npm test` fails until they
   match the token files.
6. Add a line to `CHANGELOG.md` under "Unreleased".
7. Open a pull request.

## What the validator checks

| Rule          | Checks                                                                                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `files`       | `tokens/` holds only the resolver document, the two layer folders, one folder per mode under `semantic/`, and `*.tokens.json` files of valid JSON, at least one                   |
| `schema`      | The file matches the official DTCG 2025.10 JSON Schema                                                                                                                            |
| `unsupported` | No `$extends` group and no `$ref` reference: this repository uses neither yet                                                                                                     |
| `type`        | Every token has a `$type`, its own or inherited from a group                                                                                                                      |
| `duplicate`   | A token path is declared once in each mode, across every file                                                                                                                     |
| `naming`      | Kebab-case names and scale steps                                                                                                                                                  |
| `layers`      | Primitives hold raw values; semantic tokens hold references that resolve, without a cycle, to a primitive of the same type; each property of a text style points to its own scale |
| `color`       | Every colour is a DTCG colour object in OKLCH, with an alpha from 0 to 1, in the sRGB gamut, with an exact 6-digit hex fallback                                                   |
| `shadow`      | Every shadow is a shadow object or an array of them; each colour in it follows the `color` rule, each dimension is in px, and no blur is negative                                 |
| `scale`       | Every colour scale has its eleven steps, each darker than the one before                                                                                                          |
| `dimension`   | Every dimension is a DTCG dimension object in px, never negative, and a numeric space, radius, size, stroke or font-size step N is N / 100 × 4 px                                 |
| `typography`  | Every text style holds the five DTCG properties and no other; a font family is a name or a list of names, a weight goes from 1 to 1000, and line-height step N is N / 100         |
| `modes`       | Light and dark declare the same semantic tokens, with the same types; only colours and shadows may point to other primitives in dark mode                                         |
| `contrast`    | Every pair of semantic tokens in `CONTRAST_PAIRS` is opaque and reaches its minimum, in both modes                                                                                |
| `resolver`    | `osakard.resolver.json` lists every token file, with light as the default mode                                                                                                    |
