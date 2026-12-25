/**
 * Builds `dist/index.html`: every semantic colour and shadow in light and dark mode, on the page
 * background of its mode, with the primitive it points to, every padding, spacing, corner,
 * size and border-width token drawn at its size, and every text style set in its font; then every colour
 * primitive as a swatch, with its hex, its OKLCH value and its contrast against black and white
 * text. A translucent colour has no contrast of its own: it veils half of a pattern and shows its
 * opacity instead. Then every shadow primitive lifting the surface of both modes, every space and
 * size step as a bar of its width, every radius on a square, every stroke as a line of its width, and the
 * values that make up the text styles. Tokens only, no component: those belong to the apps.
 * Generated from the token files, so it is never stale.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast, formatRatio, grade, isColorValue, isOpaque, toColor, type ColorValue } from '../src/color.ts';
import { isShadowValue, shadowLayers, type ShadowLayer } from '../src/shadow.ts';
import {
  flatten,
  indexTokens,
  isDimensionValue,
  isObject,
  loadTokenFiles,
  MODES,
  resolve,
  scopes,
  type DimensionValue,
  type Mode,
  type Token,
  type TokenFile,
} from '../src/tokens.ts';
import {
  isFontFamilyValue,
  isTypographyValue,
  TYPOGRAPHY_PROPERTIES,
  type TypographyProperty,
} from '../src/typography.ts';

type ColorToken = Token & { value: ColorValue };
type DimensionToken = Token & { value: DimensionValue };

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  version: string;
};

const allFiles = loadTokenFiles(root);
const files = allFiles.filter((file) => file.layer === 'primitives');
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

/** A colour for CSS: its hex fallback, with the alpha channel of a translucent colour. */
function paint(value: ColorValue): string {
  if (isOpaque(value)) return escape(value.hex ?? '');
  return escape(toColor(value).to('srgb').toString({ format: 'hex', collapse: false }).toLowerCase());
}

/** The opacity of a colour, as a percentage. */
const opacity = (value: ColorValue) => `${Math.round((value.alpha ?? 1) * 100)}%`;

/**
 * A translucent primitive over the right half of a checkerboard of black and white: the bare pattern
 * sits next to the veiled one.
 */
function translucentSwatch(token: ColorToken): string {
  const [l, c, h] = oklch(token.value);
  return `<li class="swatch faint translucent">
  <span class="veil" style="background:linear-gradient(90deg, transparent 50%, ${paint(token.value)} 50%), var(--checks)" aria-hidden="true"></span>
  <p class="name"><code>${escape(name(token))}</code></p>
  <dl>
    <dt class="visually-hidden">Hex</dt><dd class="hex"><code>${escape(token.value.hex ?? '')}</code></dd>
    <dt class="visually-hidden">OKLCH</dt>
    <dd class="oklch"><span><abbr title="Lightness">L</abbr> ${l}</span><span><abbr title="Chroma">C</abbr> ${c}</span><span><abbr title="Hue">H</abbr> ${h}</span></dd>
    <dt class="visually-hidden">Opacity</dt>
    <dd class="ratio">${opacity(token.value)} opacity</dd>
  </dl>
</li>`;
}

function swatch(token: ColorToken): string {
  if (!isOpaque(token.value)) return translucentSwatch(token);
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

/** Groups by scale; the single tokens (`black`, `white`...) share the group without a scale, `''`. */
const groups = new Map<string, { description: string | undefined; tokens: ColorToken[] }>();
for (const file of files) {
  const scales = (file.json['color'] ?? {}) as Record<string, Record<string, unknown>>;
  for (const token of flatten(file)) {
    if (token.type !== 'color' || !isColorValue(token.value)) continue;
    const segments = token.path.split('.');
    const scale = segments.length > 2 ? (segments[1] ?? '') : '';
    if (!groups.has(scale)) {
      const description = scale ? scales[scale]?.['$description'] : undefined;
      groups.set(scale, { description: typeof description === 'string' ? description : undefined, tokens: [] });
    }
    groups.get(scale)?.tokens.push(token as ColorToken);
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
  .map(([scale, group]) => {
    // The single tokens are headed by their names: `black, white and black-translucent`.
    const names = group.tokens.map(name);
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}` : (names[0] ?? '');
    const title = scale || list;
    const id = `group-${scale || 'single'}`;
    return `<section aria-labelledby="${id}">
  <h3 id="${id}">${escape(title)}</h3>
  ${group.description ? `<p>${escape(group.description)}</p>` : ''}
  <ul class="grid" role="list">${group.tokens.map(swatch).join('\n')}</ul>
  ${notes(group.tokens)}
</section>`;
  })
  .join('\n');

// Semantic tokens, one index per mode.
const modeIndexes = new Map<Mode, Map<string, Token>>(
  scopes(allFiles).flatMap((scope) => (scope.mode ? [[scope.mode, indexTokens(scope.files)] as const] : [])),
);
const semanticFiles = allFiles.filter((file) => file.mode === MODES[0]);
const semanticTokens = semanticFiles.flatMap(flatten);
const colorTokens = semanticTokens.filter((token) => token.type === 'color');

const PAGE_TOKEN = 'background.page';
const SCRIM_TOKEN = 'background.scrim';

/** The text tokens made for one fill, shown on it rather than on the page; and how to name it. */
const FILLS: Record<string, { fill: string; label: string }> = {
  'content.on-accent': { fill: 'background.accent', label: 'gold' },
  'content.on-destructive': { fill: 'background.destructive', label: 'red' },
};

/** The final colour of a semantic token in one mode, and the primitive it points to. */
function inMode(mode: Mode, path: string): { value: ColorValue; hex: string; css: string; primitive: string } {
  const modeIndex = modeIndexes.get(mode);
  const token = modeIndex?.get(path);
  if (!modeIndex || !token) throw new Error(`The preview needs ${path} in ${mode} mode`);
  const target = resolve(modeIndex, token);
  if (!isColorValue(target.value)) throw new Error(`${path} does not resolve to a colour`);
  return {
    value: target.value,
    hex: escape(target.value.hex ?? ''),
    css: paint(target.value),
    primitive: escape(name(target)),
  };
}

const against = (mode: Mode, path: string, ground: string) =>
  `${formatRatio(contrast(inMode(mode, path).value, inMode(mode, ground).value))}:1`;

/**
 * A token as a flat colour; text also as two letters, borders also as a line. A translucent fill
 * covers the right half of a checkerboard of the surface and the gold, which shows through it.
 */
function specimen(mode: Mode, path: string): string {
  const { value, hex, css, primitive } = inMode(mode, path);
  // A colour identical to the page would vanish: a dashed edge marks where it is.
  const edge = primitive === inMode(mode, PAGE_TOKEN).primitive ? ' same' : '';
  if (!isOpaque(value)) {
    const under = `repeating-conic-gradient(${inMode(mode, 'background.surface').css} 0 25%, ${inMode(mode, 'background.accent').css} 0 50%) 0 0 / 16px 16px`;
    return `<div class="specimen" style="background:linear-gradient(90deg, transparent 50%, ${css} 50%), ${under}"></div>`;
  }
  if (path.startsWith('background.')) return `<div class="specimen${edge}" style="background:${hex}"></div>`;
  const own = FILLS[path];
  if (own) {
    const ground = inMode(mode, own.fill).hex;
    return `<div class="specimen on-fill" style="background:${ground}"><span class="block" style="background:${hex}"></span><span class="letters" style="color:${hex}">Aa</span></div>`;
  }
  const block = `<span class="block${edge}" style="background:${hex}"></span>`;
  if (path.startsWith('content.')) {
    return `<div class="specimen">${block}<span class="letters" style="color:${hex}">Aa</span></div>`;
  }
  const width = path.startsWith('border.focus') ? 'border-width.thick' : 'border-width.thin';
  const stroke = resolve(modeIndexes.get(mode) ?? new Map(), semantic(width));
  if (!isDimensionValue(stroke.value)) throw new Error(`${width} does not resolve to a dimension`);
  const weight = `${stroke.value.value}px`;
  return `<div class="specimen">${block}<span class="line" style="height:${weight};background:${hex}"></span></div>`;
}

/** The contrast a token promises, when it promises one. */
function promise(mode: Mode, path: string): string {
  const own = FILLS[path];
  if (own) return `${against(mode, path, own.fill)} on ${own.label}`;
  if (path === SCRIM_TOKEN) return `${opacity(inMode(mode, path).value)} opacity`;
  if (path.startsWith('content.') || path === 'border.strong') return `${against(mode, path, PAGE_TOKEN)} on page`;
  if (path === 'border.focus') return `${against(mode, path, 'border.focus-inner')} on inner`;
  if (path === 'border.focus-inner') return `${against(mode, path, 'border.focus')} on focus`;
  return '';
}

/** The layers of a shadow token. */
function layersOf(token: Token): ShadowLayer[] {
  if (!isShadowValue(token.value)) throw new Error(`${token.path} is not a shadow`);
  return shadowLayers(token.value) as ShadowLayer[];
}

/** A shadow for CSS: its layers, comma-separated, each colour with its alpha. */
const boxShadow = (layers: ShadowLayer[]) =>
  layers
    .map((layer) => {
      const lengths = [layer.offsetX, layer.offsetY, layer.blur, layer.spread].map(
        (dimension) => `${dimension.value}${dimension.unit}`,
      );
      return `${layer.inset ? 'inset ' : ''}${lengths.join(' ')} ${paint(layer.color)}`;
    })
    .join(', ');

/** The layers of a shadow, one line each: x, y, blur and spread in px, then the colour's opacity. */
const layerLines = (layers: ShadowLayer[]) =>
  layers
    .map((layer) => {
      const [x, y, blur, spread] = [layer.offsetX, layer.offsetY, layer.blur, layer.spread].map((d) => d.value);
      const title = `Offset ${x} ${y}, blur ${blur}, spread ${spread}, ${layer.color.hex ?? ''} at ${opacity(layer.color)} opacity${layer.inset ? ', inset' : ''}`;
      return `<span class="layer" title="${escape(title)}">${x} ${y} ${blur} ${spread} ${opacity(layer.color)}</span>`;
    })
    .join('<br>');

/** A card filled with the surface of a mode, lifted by a shadow, on the page of that mode. */
const raised = (mode: Mode, layers: ShadowLayer[]) =>
  `<div class="specimen raised"><span class="card" style="background:${inMode(mode, 'background.surface').css};box-shadow:${escape(boxShadow(layers))}"></span></div>`;

/** A semantic shadow in one mode: the card it lifts, the primitive it points to and its layers. */
function shadowCell(mode: Mode, path: string): string {
  const modeIndex = modeIndexes.get(mode);
  const token = modeIndex?.get(path);
  if (!modeIndex || !token) throw new Error(`The preview needs ${path} in ${mode} mode`);
  const target = resolve(modeIndex, token);
  const layers = layersOf(target);
  return `<td class="${mode}"><div class="cell">${raised(mode, layers)}<div class="value"><span>${escape(name(target))}</span><br>${layerLines(layers)}</div></div></td>`;
}

function tokenCell(mode: Mode, path: string): string {
  const { hex, primitive } = inMode(mode, path);
  const ratio = promise(mode, path);
  return `<td class="${mode}"><div class="cell">${specimen(mode, path)}<div class="value"><span>${primitive}</span><br>${hex}${ratio && `<br>${ratio}`}</div></div></td>`;
}

/** The text tokens of FILLS, as a list for prose: `a, b and c`. */
const fillPaths = Object.keys(FILLS).map((path) => `<code>${escape(path)}</code>`);
const onFills = `${fillPaths.slice(0, -1).join(', ')} and ${fillPaths.at(-1) ?? ''}`;

/** The first segment of a token path: its family or its scale. */
const family = (token: Token) => token.path.split('.')[0] ?? '';

/** Colours and shadows: the semantic tokens that point to other primitives in dark mode. */
const modeTokens = semanticTokens.filter((token) => token.type === 'color' || token.type === 'shadow');

const families = [...new Set(modeTokens.map(family))];

const familyTables = families
  .map(
    (family) => `<h3 id="semantic-${escape(family)}">${escape(family)}</h3>
  <div class="scroll" tabindex="0" role="region" aria-labelledby="semantic-${escape(family)}"><table class="tokens">
    <thead><tr><th scope="col">Token</th>${MODES.map((mode) => `<th scope="col" class="${mode}">${mode === 'light' ? 'Light' : 'Dark'}</th>`).join('')}</tr></thead>
    <tbody>
${modeTokens
  .filter((token) => token.path.startsWith(`${family}.`))
  .map(
    (token) =>
      `      <tr><th scope="row"><span class="token">${escape(token.path)}</span>${escape(token.description ?? '')}</th>${MODES.map((mode) => (token.type === 'shadow' ? shadowCell : tokenCell)(mode, token.path)).join('')}</tr>`,
  )
  .join('\n')}
    </tbody>
  </table></div>`,
  )
  .join('\n  ');

const modeColors = MODES.map((mode) => {
  if (colorTokens.length === 0) return '';
  const value = (path: string) => inMode(mode, path).hex;
  return `  .tokens .${mode} { background: ${value(PAGE_TOKEN)}; color: ${value('content.primary')}; }
  .tokens .${mode} .value { color: ${value('content.secondary')}; }
  .tokens .${mode} .value span { color: ${value('content.primary')}; }`;
}).join('\n');

// Shadow primitives, each lifting the surface of both modes.
const shadowTokens = files.flatMap(flatten).filter((token) => token.type === 'shadow');
const shadowGroup = files.map((file) => file.json['shadow']).find((group) => typeof group === 'object');
const shadowDescription = (shadowGroup as Record<string, unknown> | undefined)?.['$description'];

const shadowSection =
  shadowTokens.length === 0 || semanticTokens.length === 0
    ? ''
    : `<section aria-labelledby="shadows">
  <h2 id="shadows" class="part">Shadow primitives</h2>
  ${typeof shadowDescription === 'string' ? `<p>${escape(shadowDescription)}</p>` : ''}
  <p>Each shadow lifts a card of <code>background.surface</code> over <code>background.page</code>, in both modes, so the light shadows can be seen fading on the dark page. Its layers read x, y, blur and spread in px, then the opacity of their colour.</p>
  <div class="scroll" tabindex="0" role="region" aria-labelledby="shadows"><table class="tokens">
    <thead><tr><th scope="col">Token</th>${MODES.map((mode) => `<th scope="col" class="${mode}">${mode === 'light' ? 'Light' : 'Dark'}</th>`).join('')}</tr></thead>
    <tbody>
${shadowTokens
  .map(
    (token) =>
      `      <tr><th scope="row"><span class="token">${escape(token.path)}</span>${escape(token.description ?? '')}</th>${MODES.map((mode) => `<td class="${mode}"><div class="cell">${raised(mode, layersOf(token))}<div class="value">${layerLines(layersOf(token))}</div></div></td>`).join('')}</tr>`,
  )
  .join('\n')}
    </tbody>
  </table></div>
</section>`;

// Padding, spacing, corners and border widths: semantic tokens that point to the same primitive in
// both modes.
const isDimension = (token: Token): token is DimensionToken =>
  token.type === 'dimension' && isDimensionValue(token.value);

/** The `$description` of a top-level group, such as `space`, as a paragraph. */
function groupDescription(group: string, from: TokenFile[]): string {
  const description = from.map((file) => file.json[group]).find(isObject)?.['$description'];
  return typeof description === 'string' ? `<p>${escape(description)}</p>` : '';
}

const px = (token: DimensionToken) => `${token.value.value}px`;
const label = (token: DimensionToken) => `${token.value.value} ${escape(token.value.unit)}`;

/**
 * Each semantic dimension family and the primitive scale it points to, in the order the preview
 * draws them: space inside, space between, corners, sizes, then border widths.
 */
const DIMENSION_FAMILIES: Record<string, string> = {
  padding: 'space',
  spacing: 'space',
  corner: 'radius',
  'control-height': 'size',
  'icon-size': 'size',
  'border-width': 'stroke',
};
const DIMENSION_ORDER = Object.keys(DIMENSION_FAMILIES);

/** The family of a semantic dimension, or an error for a family the preview cannot draw. */
function dimensionFamily(token: Token): string {
  const group = family(token);
  if (!(group in DIMENSION_FAMILIES)) {
    throw new Error(`${token.path}: the preview does not know how to draw the "${group}" family`);
  }
  return group;
}

/** A semantic token by its path, as the first mode holds it. */
function semantic(path: string): Token {
  const token = modeIndexes.get(MODES[0])?.get(path);
  if (!token) throw new Error(`The preview needs ${path}`);
  return token;
}

/** The primitive a semantic dimension resolves to, the same in every mode. */
function dimensionTarget(token: Token): DimensionToken {
  const scale = DIMENSION_FAMILIES[dimensionFamily(token)];
  const modeIndex = modeIndexes.get(MODES[0]);
  const target = modeIndex && resolve(modeIndex, token);
  if (!target || !isDimension(target)) throw new Error(`${token.path} does not resolve to a dimension`);
  if (family(target) !== scale) throw new Error(`${token.path} points to ${target.path}, not to a ${scale} step`);
  return target;
}

/**
 * A semantic dimension drawn at its size: a padding around a block, a gap between blocks, a corner,
 * a block of that height, a square of that side, a border of that width.
 */
function dimensionSpecimen(token: Token, target: DimensionToken): string {
  const size = px(target);
  const group = dimensionFamily(token);
  switch (group) {
    case 'padding':
      return `<div class="pad" style="padding:${size}"><span class="pad-content"></span></div>`;
    case 'spacing':
      return `<div class="gap" style="gap:${size}"><span></span><span></span><span></span></div>`;
    case 'corner':
      return `<span class="round" style="border-radius:${size}"></span>`;
    case 'control-height':
      return `<span class="control" style="height:${size}"></span>`;
    case 'icon-size':
      return `<span class="icon" style="width:${size};height:${size}"></span>`;
    case 'border-width':
      return `<span class="outlined" style="border-width:${size}"></span>`;
    default:
      throw new Error(`${token.path}: no specimen for the "${group}" family`);
  }
}

const dimensionSemantic = semanticTokens.filter((token) => token.type === 'dimension');

const rank = (group: string) => DIMENSION_ORDER.indexOf(group);

const dimensionTables = [...new Set(dimensionSemantic.map(dimensionFamily))]
  .sort((a, b) => rank(a) - rank(b))
  .map(
    (group) => `<h3 id="semantic-${escape(group)}">${escape(group)}</h3>
  ${groupDescription(group, semanticFiles)}
  <table class="dims">
    <thead><tr><th scope="col">Token</th><th scope="col">Points to</th><th scope="col">Specimen</th></tr></thead>
    <tbody>
${dimensionSemantic
  .filter((token) => family(token) === group)
  .map((token) => {
    const target = dimensionTarget(token);
    return `      <tr><th scope="row"><span class="token">${escape(token.path)}</span>${escape(token.description ?? '')}</th><td class="value"><span>${escape(target.path)}</span><br>${label(target)}</td><td><div class="dim-specimen">${dimensionSpecimen(token, target)}</div></td></tr>`;
  })
  .join('\n')}
    </tbody>
  </table>`,
  )
  .join('\n  ');

/** The roles set in capitals: DTCG has no property for the case, so it is a rule (docs/consuming.md). */
const CAPITALS = ['display', 'heading', 'label'];

/** A French text in each style: accented capitals show whether two lines have room. */
const SAMPLE = 'Édition spéciale, reçue à Orléans&nbsp;: 1&nbsp;240,50&nbsp;€';

/** A list of font names for CSS; a generic family, such as `sans-serif`, takes no quotes. */
const fontStack = (names: string | string[]) =>
  [names]
    .flat()
    .map((font) => (/^[a-z-]+$/.test(font) ? font : `'${font}'`))
    .join(', ');

/** A text style: the primitive each property points to, the CSS that draws it, and its size in px. */
function textStyle(token: Token): { css: string; size: string; primitives: string[] } {
  const style = token.value;
  if (!isTypographyValue(style)) throw new Error(`${token.path} is not a text style`);
  const modeIndex = modeIndexes.get(MODES[0]) ?? new Map<string, Token>();
  const target = (key: TypographyProperty) =>
    resolve(modeIndex, { ...token, path: `${token.path}.${key}`, value: style[key] });
  const [family, weight] = [target('fontFamily').value, target('fontWeight').value];
  const [size, spacing] = [target('fontSize').value, target('letterSpacing').value];
  const ratio = target('lineHeight').value;
  if (!isFontFamilyValue(family) || !isDimensionValue(size) || !isDimensionValue(spacing)) {
    throw new Error(`${token.path} does not resolve to a text style`);
  }
  const capitals = CAPITALS.includes(token.path.split('.')[1] ?? '') ? ';text-transform:uppercase' : '';
  return {
    css: `font:${String(weight)} ${size.value}px/${String(ratio)} ${fontStack(family)};font-variant-numeric:tabular-nums;letter-spacing:${spacing.value}px${capitals}`,
    size: `${size.value} / ${size.value * Number(ratio)} px`,
    primitives: (Object.keys(TYPOGRAPHY_PROPERTIES) as TypographyProperty[]).map((key) => target(key).path),
  };
}

const textTokens = semanticTokens.filter((token) => token.type === 'typography');

const typographyTable =
  textTokens.length === 0
    ? ''
    : `<h3 id="semantic-typography">typography</h3>
  ${groupDescription('typography', semanticFiles)}
  <table class="dims text-styles">
    <thead><tr><th scope="col">Token</th><th scope="col">Points to</th><th scope="col">Specimen</th></tr></thead>
    <tbody>
${textTokens
  .map((token) => {
    const { css, size, primitives } = textStyle(token);
    return `      <tr><th scope="row"><span class="token">${escape(token.path)}</span>${escape(token.description ?? '')}</th><td class="value"><span>${primitives.map(escape).join('<br>')}</span><br>${size}</td><td><p class="sample" lang="fr" style="${escape(css)}">${SAMPLE}</p></td></tr>`;
  })
  .join('\n')}
    </tbody>
  </table>`;

const semanticSection =
  semanticTokens.length === 0
    ? ''
    : `<section aria-labelledby="semantic">
  <h2 id="semantic" class="part">Semantic tokens</h2>
  <p>${semanticTokens.length} tokens, one name in both modes: what apps use. Each colour sits on the page background of its mode; ${onFills} sit on the fill they are made for, and <code>${SCRIM_TOKEN}</code> covers half of a pattern, which shows through it. Each semantic shadow lifts a card of <code>background.surface</code> over the page of its mode; its layers read x, y, blur and spread in px, then the opacity of their colour. Padding, spacing, corners, sizes and border widths point to the same primitive in both modes, drawn here at their size. So do the text styles, each shown with its size and line height; prices and columns of numbers take tabular figures.</p>
  ${familyTables}
  ${dimensionTables}
  ${typographyTable}
</section>
<h2 class="part">Colour primitives</h2>`;

// Space, radius, size and stroke primitives.
const dimensionTokens = files.flatMap(flatten).filter(isDimension);
const spaceTokens = dimensionTokens.filter((token) => family(token) === 'space');
const radiusTokens = dimensionTokens.filter((token) => family(token) === 'radius');
const sizeTokens = dimensionTokens.filter((token) => family(token) === 'size');
const strokeTokens = dimensionTokens.filter((token) => family(token) === 'stroke');

const use = (token: Token) => (token.description ? `<span class="use">${escape(token.description)}</span>` : '');

/** The steps of a scale, each drawn as a bar of its width. */
const barList = (tokens: DimensionToken[]) => `<ul class="spaces" role="list">
${tokens
  .map(
    (token) =>
      `  <li class="space"><code class="name">${escape(token.path)}</code><span class="size">${label(token)}</span><span class="bar-track"><span class="bar" style="width:${px(token)}"></span></span>${use(token)}</li>`,
  )
  .join('\n')}
</ul>`;

const radiusList = `<ul class="radii" role="list">
${radiusTokens
  .map(
    (token) =>
      `  <li class="radius"><span class="corner" style="border-radius:${px(token)}"></span><code class="name">${escape(token.path)}</code><span class="size">${label(token)}</span>${use(token)}</li>`,
  )
  .join('\n')}
</ul>`;

const strokeList = `<ul class="strokes" role="list">
${strokeTokens
  .map(
    (token) =>
      `  <li class="stroke"><code class="name">${escape(token.path)}</code><span class="size">${label(token)}</span><span class="stroke-line" style="height:${px(token)}"></span>${use(token)}</li>`,
  )
  .join('\n')}
</ul>`;

const dimensionSection =
  dimensionTokens.length === 0
    ? ''
    : `<section aria-labelledby="dimensions">
  <h2 id="dimensions" class="part">Space, radius, size and stroke primitives</h2>
  <p>Raw values that apps reach only through padding, spacing, corner, control-height, icon-size and border-width tokens. A px is a CSS pixel on the web and a point on Apple platforms.</p>
  ${
    spaceTokens.length === 0
      ? ''
      : `<h3 id="dimension-space">space</h3>
  ${groupDescription('space', files)}
  ${barList(spaceTokens)}`
  }
  ${
    radiusTokens.length === 0
      ? ''
      : `<h3 id="dimension-radius">radius</h3>
  ${groupDescription('radius', files)}
  ${radiusList}`
  }
  ${
    sizeTokens.length === 0
      ? ''
      : `<h3 id="dimension-size">size</h3>
  ${groupDescription('size', files)}
  ${barList(sizeTokens)}`
  }
  ${
    strokeTokens.length === 0
      ? ''
      : `<h3 id="dimension-stroke">stroke</h3>
  ${groupDescription('stroke', files)}
  ${strokeList}`
  }
</section>`;

// Typography primitives: the values a text style is made of.
const TEXT_SCALES: string[] = Object.values(TYPOGRAPHY_PROPERTIES).map(({ scale }) => scale);
const textPrimitives = files.flatMap(flatten).filter((token) => TEXT_SCALES.includes(family(token)));

/** The value of a typography primitive: `14 px`, `1.5` or `Inter, system-ui, sans-serif`. */
function textValue(token: Token): string {
  if (isDimension(token)) return label(token);
  if (token.type === 'fontFamily' && isFontFamilyValue(token.value)) return escape([token.value].flat().join(', '));
  return escape(String(token.value));
}

const typographySection =
  textPrimitives.length === 0
    ? ''
    : `<section aria-labelledby="typography">
  <h2 id="typography" class="part">Typography primitives</h2>
  <p>Raw values that apps reach only through typography tokens.</p>
  ${TEXT_SCALES.map(
    (scale) => `<h3 id="typography-${scale}">${scale}</h3>
  ${groupDescription(scale, files)}
  <ul class="texts" role="list">
${textPrimitives
  .filter((token) => family(token) === scale)
  .map(
    (token) =>
      `    <li class="text"><code class="name">${escape(token.path)}</code><span class="size">${textValue(token)}</span>${use(token)}</li>`,
  )
  .join('\n')}
  </ul>`,
  ).join('\n  ')}
</section>`;

const hex = (path: string) => escape(color(path).hex ?? '');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Design tokens · Osakard Studio foundation</title>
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
    --checks: repeating-conic-gradient(var(--black) 0 25%, var(--white) 0 50%) 0 0 / 12px 12px;
    --accent: ${hex('color.lilac.500')};
    --accent-subtle: ${hex('color.lilac.100')};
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
  .swatch.translucent { background: var(--page); color: var(--black); }
  .veil { display: block; align-self: stretch; grid-column: 1 / -1; height: 32px; }
  .swatch p, .swatch dl, .swatch dd { margin: 0; }
  .swatch dl { display: contents; }
  .name { font-weight: 600; font-size: 13px; }
  .hex { font-size: 13px; font-weight: 600; text-align: right; }
  .oklch { display: flex; gap: 10px; font: 11px/1.4 ui-monospace, Menlo, monospace; }
  .ratio { font-size: 11px; font-weight: 600; text-align: right; }
  h2.part { font-size: 36px; margin-top: 72px; }
  header + section h2.part { margin-top: 48px; }
  h3 { font: 600 24px/1 'Barlow Condensed', sans-serif; text-transform: uppercase; margin: 40px 0 12px; }
  .scroll { overflow-x: auto; }
  .scroll:focus-visible { outline: 2px solid ${hex('color.yellow.300')}; outline-offset: 2px; box-shadow: 0 0 0 2px ${hex('color.gray.950')}; }
  .tokens { width: 100%; min-width: 960px; table-layout: fixed; border-collapse: separate; border-spacing: 0; }
  .tokens th { text-align: left; font-weight: 400; }
  .tokens thead th { width: 35%; padding: 14px 24px; font-weight: 600; }
  .tokens thead th:first-child { width: 30%; padding-left: 0; }
  .tokens tbody th { padding: 8px 32px 8px 0; border-top: 1px solid var(--border); color: var(--muted); }
  .tokens .token { display: block; font-size: 16px; font-weight: 600; color: var(--black); }
  .tokens td { padding: 4px 24px; }
${modeColors}
  .cell { display: flex; align-items: center; gap: 20px; }
  .specimen { flex: 1 1 0; height: 80px; display: flex; align-items: center; gap: 20px; }
  .specimen.on-fill { padding: 0 12px; }
  .same { outline: 1px dashed var(--outline); outline-offset: -1px; }
  .block { flex: none; width: 56px; height: 56px; }
  .letters { font: 600 48px/1 'Barlow Condensed', sans-serif; }
  .line { flex: 1 1 0; }
  .specimen.raised { height: 120px; justify-content: center; }
  .card { flex: none; width: 112px; height: 64px; }
  .raised + .value { width: 152px; }
  .layer { white-space: nowrap; }
  .value { flex: none; width: 136px; font: 13px/1.5 ui-monospace, Menlo, monospace; }
  .notes { margin: 12px 0 0; padding: 0; list-style: none; display: grid; gap: 4px; }
  .notes li { display: grid; grid-template-columns: 18ch 1fr; gap: 8px; }
  .notes code { font-weight: 600; }
  .dims { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; }
  .dims th { text-align: left; font-weight: 400; }
  .dims thead th { padding: 14px 24px; font-weight: 600; }
  .dims thead th:first-child { width: 30%; padding-left: 0; }
  .dims thead th:nth-child(2) { width: 184px; }
  .dims tbody th { padding: 8px 32px 8px 0; border-top: 1px solid var(--border); color: var(--muted); }
  .dims .token { display: block; font-size: 16px; font-weight: 600; color: var(--black); }
  .dims td { padding: 4px 24px; border-top: 1px solid var(--border); }
  .dims .value { width: auto; color: var(--muted); }
  .dims .value span { color: var(--black); }
  .dim-specimen { height: 80px; display: flex; align-items: center; }
  .pad { display: inline-flex; background: var(--accent-subtle); outline: 1px dashed var(--accent); outline-offset: -1px; }
  .pad-content { width: 72px; height: 24px; background: var(--accent); }
  .gap { display: flex; }
  .gap span { width: 24px; height: 24px; background: var(--accent); }
  .round { width: 112px; height: 56px; background: var(--accent-subtle); border: 2px solid var(--accent); }
  .spaces, .radii { margin: 0; padding: 0; list-style: none; }
  .space { display: grid; grid-template-columns: 10ch 7ch 80px 1fr; gap: 16px; align-items: center; padding: 10px 0; border-top: 1px solid var(--border); }
  .space .name, .radius .name { font-weight: 600; font-size: 13px; }
  .size { font: 13px/1.5 ui-monospace, Menlo, monospace; }
  .bar-track { display: flex; }
  .bar { height: 24px; background: var(--accent); }
  .use { color: var(--muted); }
  .radii { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 24px; }
  .radius { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; align-content: start; }
  .radius .corner { grid-column: 1 / -1; width: 96px; height: 96px; margin-bottom: 10px; background: var(--accent-subtle); border: 2px solid var(--accent); }
  .radius .use { grid-column: 1 / -1; }
  .control { width: 112px; background: var(--accent-subtle); outline: 1px dashed var(--accent); outline-offset: -1px; }
  .icon { background: var(--accent); }
  .outlined { width: 112px; height: 56px; background: var(--accent-subtle); border: 0 solid var(--accent); }
  .strokes { margin: 0; padding: 0; list-style: none; }
  .stroke { display: grid; grid-template-columns: 10ch 7ch 80px 1fr; gap: 16px; align-items: center; padding: 10px 0; border-top: 1px solid var(--border); }
  .stroke .name { font-weight: 600; font-size: 13px; }
  .stroke-line { display: block; background: var(--accent); }
  .text-styles td { padding-top: 16px; padding-bottom: 16px; }
  .text-styles thead th:nth-child(2) { width: 288px; }
  .sample { margin: 0; overflow-wrap: break-word; }
  .texts { margin: 0; padding: 0; list-style: none; }
  .text { display: grid; grid-template-columns: 28ch 44ch 1fr; gap: 16px; align-items: baseline; padding: 10px 0; border-top: 1px solid var(--border); }
  .text .name { font-weight: 600; font-size: 13px; }
  @media (max-width: 719px) {
    body { padding: 32px 16px; }
    .tokens { min-width: 0; }
    .tokens tr { display: grid; grid-template-columns: 1fr 1fr; }
    .tokens tr > :first-child { grid-column: 1 / -1; }
    .tokens thead th, .tokens thead th:first-child { width: auto; }
    .tokens tbody th { padding: 16px 0 12px; }
    .tokens td, .tokens thead th:not(:first-child) { padding: 12px; }
    .cell { flex-direction: column; align-items: stretch; gap: 8px; }
    .specimen { flex: none; }
    .value, .raised + .value { width: auto; }
    .dims thead th:first-child, .dims thead th:nth-child(2) { width: auto; }
    .dims tr { display: grid; grid-template-columns: auto 1fr; }
    .dims tr > :first-child { grid-column: 1 / -1; }
    .dims tbody th { padding: 16px 0 8px; }
    .dims td, .dims thead th:not(:first-child) { padding: 8px 12px; border-top: 0; }
    .space { grid-template-columns: 10ch 7ch 1fr; row-gap: 4px; }
    .space .use { grid-column: 1 / -1; }
    .stroke { grid-template-columns: 10ch 7ch 1fr; row-gap: 4px; }
    .stroke .use { grid-column: 1 / -1; }
    .text-styles thead { position: absolute; clip-path: inset(50%); }
    .text-styles tr { grid-template-columns: minmax(0, 1fr); }
    .text { grid-template-columns: 1fr; gap: 4px; }
  }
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
  <h1>Design tokens</h1>
  <p>Osakard Studio design system foundation, built from the main branch (last release: ${escape(version)}). Semantic tokens first, in light and dark mode; then the primitives, raw values that apps reach only through semantic tokens: colours, shadows, space, radius, size and stroke, then the values of the text styles. Each colour swatch shows its hex fallback, its OKLCH lightness, chroma and hue, and the contrast of the more readable text colour, black or white. WCAG 2.1: AA from 4.5:1; AA large from 3:1, for text of 24 px, or 18.66 px bold. Ratios are rounded down.</p>
  <p class="meta">Generated from <code>tokens/</code>.</p>
</header>
${semanticSection}
${sections}
${shadowSection}
${dimensionSection}
${typographySection}
</main>
</body>
</html>
`;

mkdirSync(new URL('../dist', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/index.html', import.meta.url), html);
console.log('Built dist/index.html');
