# osakard-design-system-foundation

Shared design tokens of the Osakard Studio apps, as platform-agnostic JSON (DTCG 2025.10). Read
`README.md` first, then `CONTRIBUTING.md` and `docs/` for the task at hand. Files are in English.

This repository is public: every file must be ready to be read by anyone. No internal notes, no
draft labels, no placeholder.

## Rules

- Two token layers: primitives and semantic tokens. Never add component tokens.
- Nothing platform-specific here: no transformer, no Style Dictionary config, no generated Swift,
  CSS or TypeScript for apps. Transformers live in each app.
- The colour primitives are locked: change a value only when the maintainer asks.
- One theme, in light and dark modes: a mode points semantic tokens to other primitives.
- A semantic token always points to a primitive, never to a raw value.
- Colours are DTCG colour objects in OKLCH with a 6-digit lowercase hex fallback; `npm run validate`
  prints the expected hex.
- When a token changes, `npm test` checks the token lists of `README.md` and `docs/naming.md`, and
  the contrast tables of `docs/color-usage.md`: update them from its message.
- `npm run check` passes before any change is handed over.
- Commit messages: `Verb + short description` (see `CONTRIBUTING.md`), with the Claude
  `Co-Authored-By` trailer. Commit and push only when the maintainer asks.
