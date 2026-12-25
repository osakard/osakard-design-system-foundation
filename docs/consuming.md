# Using the foundation in an app

The foundation ships JSON only. Each app turns it into its own platform code.

## How an app gets a version

1. **Pick a version.** Every release is a git tag, `v0.3.0` for example.
2. **Fetch the tokens at that tag.** In an app's GitHub workflow:

   ```yaml
   - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
     with:
       repository: ${{ github.repository_owner }}/osakard-design-system-foundation
       ref: v0.3.0
       path: foundation
       sparse-checkout: tokens
   ```

3. **Transform them in the app.** The app's own transformer (Style Dictionary, a Swift template,
   anything else) reads `foundation/tokens/` and writes the app's code.
4. **Open a pull request in the app** with the regenerated code, so every change of the design
   system is reviewed where it lands.

## Reading the token files

- A colour is `{ "colorSpace": "oklch", "components": [L, C, H], "hex": "#rrggbb" }`. Platforms
  that support OKLCH (CSS `oklch()`) can use the components; others use `hex`, the exact 8-bit
  sRGB value. The hue is `"none"` for black, white and grays. A translucent colour, such as
  `color.black-translucent`, adds `alpha`, from 0 to 1: its `hex` stays opaque, so an app that reads
  `hex` applies the alpha itself.
- A dimension, a space, a radius, a size, a stroke, a text size or a letter spacing, is
  `{ "value": 16, "unit": "px" }`. A px is a CSS pixel on the web and a point on Apple platforms. On
  the web, an app may convert a space, a radius or a size to rem: 16 px is 1 rem at the default text
  size. A stroke stays in px, since 1 px as a rem can round to nothing. Text sizes and letter spacing
  are covered in [reading a text style](#reading-a-text-style). The app's transformer does the
  conversion; the tokens stay in px.
- A shadow (`$type: "shadow"`) is one layer, or an array of layers drawn together on the same
  element, as CSS draws the comma-separated layers of one `box-shadow`. DTCG allows both forms, so
  a transformer reads both, even though the shadows here are arrays. Each layer has a `color`, an
  `offsetX`, an `offsetY`, a `blur` and a `spread`. A translucent colour keeps an opaque `hex`, so
  an app that reads `hex` applies the `alpha` itself. The offsets, the blur and the spread are
  dimensions in px, read as above. The spread can be negative, which pulls the shadow in under the
  element. Where a platform's shadow has no spread or blurs differently, the app's transformer
  adapts the values.
- A text style (`$type: "typography"`) is an object of five references, one per property: see
  [reading a text style](#reading-a-text-style).
- Padding, spacing, corner, control-height, icon-size, border-width and typography tokens are the
  same in both modes: only colours and shadows change with the mode. A border reads two tokens: its
  colour from `border`, its width from `border-width`.
- A `control-height` is a minimum (`min-height` in CSS, `frame(minHeight:)` in SwiftUI), so that a
  control grows with its text. An icon beside text grows with it too: a size in rem on the web,
  `@ScaledMetric` in SwiftUI.
- `osakard.resolver.json` says which files make up each mode: the primitives, then the semantic
  tokens of `light` (the default) or `dark`. It follows the
  [DTCG Resolver Module 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-resolver-20251028/).
  `v0.0.1` holds the colour primitives only. The resolver and the semantic colours start at
  `v0.1.0`; shadows, space, corners, border widths and typography start at `v0.2.0`; sizes and the
  `body.x-large` styles start at `v0.3.0`.
- `$type` is usually set on a group and inherited by every token below it.
- A semantic token's `$value` is a curly-brace reference (`{color.gray.950}`, `{shadow.100}`):
  follow it, possibly through other semantic tokens, to a primitive. In a text style, follow the
  reference of each property.
- Each file's `$schema` names the official DTCG 2025.10 schema, so an editor or validator can check
  it.

## Reading a text style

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

- **Font family.** A list of names, the typeface first, then its fallbacks for the web. A native app
  reads the first name only. Barlow Condensed and Inter are not in this repository: each app bundles
  the weights it uses, with their licence, the SIL Open Font License. Check at launch that the fonts
  load, since a platform may replace a missing one with its own without an error.
- **Size.** In px, converted to rem on the web and scaled with the reader's text size on Apple
  platforms (Dynamic Type), so that text grows when the reader asks for it.
- **Line height.** A ratio of the text size, without a unit, as CSS reads it. Where a platform adds
  line spacing to the natural height of the font instead, the app adds only the difference, computed
  on the scaled font.
- **Letter spacing.** In px at the size of the style. It grows with the text: divide it by the text
  size to get em on the web, and scale it with the font on Apple platforms.
- **Capitals.** Every style in Barlow Condensed (`display`, `heading` and `label`) is shown in
  capitals; a style in Inter never is. Change the case when drawing the text (`text-transform` in
  CSS, `textCase` in SwiftUI) and keep the source in sentence case, which translators and copied text
  need.
- **Tabular figures.** Prices, quantities, percentages and columns of numbers use figures of equal
  width, whatever their style: `font-variant-numeric: tabular-nums` in CSS, `monospacedDigit()` in
  SwiftUI.

DTCG has no property for the last two, so they are rules rather than values.

## Why transformers live in the apps

Two apps may need different outputs, or a template written for one of them only. A transformer
that serves one app is not foundation, so this repository stays platform-agnostic.

## Versions

Versions follow [Semantic Versioning](https://semver.org/), read for tokens:

| Change                                                          | Version |
| --------------------------------------------------------------- | ------- |
| A token is removed or renamed, or a semantic token changes role | Major   |
| A token is added                                                | Minor   |
| A value is adjusted without changing its role; docs and tooling | Patch   |

Before 1.0.0, any release may change tokens; the changelog says which.
