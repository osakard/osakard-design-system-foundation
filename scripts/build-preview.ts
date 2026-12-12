/**
 * Builds `dist/index.html`: every colour primitive as a swatch, with its hex, its OKLCH value and
 * its contrast against black and white text. Generated from the token files, so it is never stale.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast, formatRatio, grade, isColorValue, toColor, type ColorValue } from '../src/color.ts';
import { flatten, indexTokens, loadTokenFiles, type Token } from '../src/tokens.ts';

type ColorToken = Token & { value: ColorValue };

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  version: string;
};

const files = loadTokenFiles(root).filter((file) => file.layer === 'primitives');
const index = indexTokens(files);

function color(path: string): ColorValue {
  const token = index.get(path);
  if (!token || !isColorValue(token.value)) throw new Error(`The preview needs ${path}`);
  return token.value;
}

const BLACK = color('color.black');
const WHITE = color('color.white');
const PAGE = color('color.gray.50');

/** Below this contrast with the page, a swatch's edge disappears. */
const FAINT = 1.5;

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** OKLCH components at a fixed precision, whatever space the token is written in. */
function oklch(value: ColorValue): [string, string, string] {
  const [l, c, h] = toColor(value).to('oklch').coords;
  const chroma = c ?? 0;
  const hue = h === null || Number.isNaN(h) || chroma < 0.0005 ? 'none' : (h ?? 0).toFixed(1);
  return [`${((l ?? 0) * 100).toFixed(1)}%`, chroma.toFixed(3), hue];
}

/** The token path without the `color.` prefix: `gray.50`. */
const name = (token: Token) => token.path.replace(/^color\./, '');

function swatch(token: ColorToken): string {
  const onBlack = contrast(token.value, BLACK);
  const onWhite = contrast(token.value, WHITE);
  const blackText = onBlack >= onWhite;
  const best = Math.max(onBlack, onWhite);
  const [l, c, h] = oklch(token.value);
  // A swatch almost as light as the page gets an outline, so its edge stays visible.
  const faint = contrast(token.value, PAGE) < FAINT ? ' faint' : '';
  return `<li class="swatch${faint}" style="background:${escape(token.value.hex ?? '')};color:${blackText ? 'var(--black)' : 'var(--white)'}">
  <p class="name"><code>${escape(name(token))}</code></p>
  <dl>
    <dt class="visually-hidden">Hex</dt><dd class="hex"><code>${escape(token.value.hex ?? '')}</code></dd>
    <dt class="visually-hidden">OKLCH</dt>
    <dd class="oklch"><span><abbr title="Lightness">L</abbr> ${l}</span><span><abbr title="Chroma">C</abbr> ${c}</span><span><abbr title="Hue">H</abbr> ${h}</span></dd>
    <dt class="visually-hidden">Text contrast</dt>
    <dd class="ratio"><span class="visually-hidden">${blackText ? 'Black' : 'White'} text, </span>${formatRatio(best)}<span class="visually-hidden"> to 1,</span> ${grade(best)}</dd>
  </dl>
</li>`;
}

const groups = new Map<string, { description: string | undefined; tokens: ColorToken[] }>();
for (const file of files) {
  const scales = (file.json['color'] ?? {}) as Record<string, Record<string, unknown>>;
  for (const token of flatten(file)) {
    if (token.type !== 'color' || !isColorValue(token.value)) continue;
    const segments = token.path.split('.');
    const scale = segments.length > 2 ? (segments[1] ?? '') : '';
    const title = scale || 'black and white';
    if (!groups.has(title)) {
      const description = scale ? scales[scale]?.['$description'] : undefined;
      groups.set(title, { description: typeof description === 'string' ? description : undefined, tokens: [] });
    }
    groups.get(title)?.tokens.push(token as ColorToken);
  }
}

function notes(tokens: Token[]): string {
  const described = tokens.filter((token) => token.description);
  if (described.length === 0) return '';
  const items = described.map(
    (token) => `<li><code>${escape(name(token))}</code> ${escape(token.description ?? '')}</li>`,
  );
  return `<ul class="notes">${items.join('')}</ul>`;
}

const sections = [...groups]
  .map(([title, group]) => {
    const id = `group-${title.replaceAll(' ', '-')}`;
    return `<section aria-labelledby="${id}">
  <h2 id="${id}">${escape(title)}</h2>
  ${group.description ? `<p>${escape(group.description)}</p>` : ''}
  <ul class="grid" role="list">${group.tokens.map(swatch).join('\n')}</ul>
  ${notes(group.tokens)}
</section>`;
  })
  .join('\n');

const hex = (path: string) => escape(color(path).hex ?? '');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Colour primitives · Osakard Studio foundation</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>
  :root {
    color-scheme: light;
    --black: ${hex('color.black')};
    --white: ${hex('color.white')};
    --page: ${hex('color.gray.50')};
    --border: ${hex('color.gray.200')};
    --outline: ${hex('color.gray.500')};
    --muted: ${hex('color.gray.700')};
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 48px 32px; background: var(--page); color: var(--black); font: 14px/1.5 Inter, system-ui, sans-serif; }
  main { max-width: 1440px; margin: 0 auto; }
  h1, h2 { font-family: 'Barlow Condensed', sans-serif; font-weight: 600; text-transform: uppercase; margin: 0; }
  h1 { font-size: 48px; line-height: 1; }
  h2 { font-size: 24px; margin-top: 48px; }
  header p, section > p { margin: 8px 0 16px; max-width: 72ch; }
  .meta { color: var(--muted); }
  code { font-family: ui-monospace, Menlo, monospace; }
  abbr { text-decoration: none; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .grid { display: grid; grid-template-columns: 1fr; margin: 0; padding: 0; list-style: none; }
  .swatch { padding: 10px 12px; border: 1px solid var(--border); display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; align-items: baseline; }
  .swatch.faint { box-shadow: inset 0 0 0 1px var(--outline); }
  .swatch p, .swatch dl, .swatch dd { margin: 0; }
  .swatch dl { display: contents; }
  .name { font-weight: 600; font-size: 13px; }
  .hex { font-size: 13px; font-weight: 600; text-align: right; }
  .oklch { display: flex; gap: 10px; font: 11px/1.4 ui-monospace, Menlo, monospace; }
  .ratio { font-size: 11px; font-weight: 600; text-align: right; }
  .notes { margin: 12px 0 0; padding: 0; list-style: none; display: grid; gap: 4px; }
  .notes li { display: grid; grid-template-columns: 10ch 1fr; gap: 8px; }
  .notes code { font-weight: 600; }
  @media (min-width: 720px) {
    .grid { grid-template-columns: repeat(6, 1fr); }
    .swatch { min-height: 148px; display: flex; flex-direction: column; justify-content: space-between; gap: 6px; }
    .swatch dl { display: flex; flex-direction: column; gap: 6px; }
    .hex, .ratio { text-align: left; }
    .oklch { flex-direction: column; gap: 0; }
  }
  @media (min-width: 1200px) {
    .grid { grid-template-columns: repeat(11, 1fr); }
  }
</style>
</head>
<body>
<main>
<header>
  <h1>Colour primitives</h1>
  <p>Osakard Studio design system foundation, version ${escape(version)}. Raw values only: apps reach them through semantic tokens. Each swatch shows its hex fallback, its OKLCH lightness, chroma and hue, and the contrast of the more readable text colour, black or white. WCAG 2.1: AA from 4.5:1; AA large from 3:1, for text of 24 px, or 18.66 px bold. Ratios are rounded down.</p>
  <p class="meta">Generated from <code>tokens/primitives/</code>.</p>
</header>
${sections}
</main>
</body>
</html>
`;

mkdirSync(new URL('../dist', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/index.html', import.meta.url), html);
console.log('Built dist/index.html');
