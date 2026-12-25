import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'node:test';
import { AA_NORMAL_TEXT, contrast, isColorValue, isOpaque, type ColorValue } from '../src/color.ts';
import { CONTRAST_PAIRS, pairContrast, SCALE_STEPS } from '../src/rules.ts';
import { isShadowValue, shadowLayers, type ShadowLayer } from '../src/shadow.ts';
import {
  flatten,
  indexTokens,
  isDimensionValue,
  loadTokenFiles,
  MODES,
  referencePath,
  scopes,
  type Mode,
  type Token,
} from '../src/tokens.ts';
import { isFontFamilyValue, isTypographyValue, type TypographyProperty } from '../src/typography.ts';

const files = loadTokenFiles(fileURLToPath(new URL('..', import.meta.url)));
const index = indexTokens(files);
const doc = readFileSync(new URL('../docs/color-usage.md', import.meta.url), 'utf8');

const BLACK: ColorValue = { colorSpace: 'srgb', components: [0, 0, 0] };
const WHITE: ColorValue = { colorSpace: 'srgb', components: [1, 1, 1] };

function color(path: string): ColorValue {
  const token = index.get(path);
  assert.ok(token && isColorValue(token.value), `${path} is missing`);
  return token.value;
}

/** The rows `| \`scale\` | step | step |` of the table under a heading. */
function table(heading: string): [string, string, string][] {
  const section = doc.split(/^## /m).find((part) => part.startsWith(heading));
  assert.ok(section, `section "${heading}" not found`);
  const rows = [...section.matchAll(/^\| `(\w+)`\s*\| (\d+)\s*\| (\d+)\s*\|$/gm)];
  assert.ok(rows.length > 0, `no table under "${heading}"`);
  return rows.map(([, scale, a, b]) => [scale ?? '', a ?? '', b ?? '']);
}

/** The steps of a scale that reach AA against a colour. */
const readable = (scale: string, against: ColorValue) =>
  SCALE_STEPS.filter((step) => contrast(color(`color.${scale}.${step}`), against) >= AA_NORMAL_TEXT);

describe('docs/color-usage.md', () => {
  test('every opaque primitive reaches AA with black or white text', () => {
    for (const token of index.values()) {
      // What shows through a translucent colour decides its contrast: the guide leaves it out.
      if (!isColorValue(token.value) || !isOpaque(token.value)) continue;
      const best = Math.max(contrast(token.value, BLACK), contrast(token.value, WHITE));
      assert.ok(best >= AA_NORMAL_TEXT, `${token.path} reaches ${best.toFixed(2)} at best`);
    }
  });

  test('border.default never takes the gray of a neutral fill', () => {
    for (const scope of scopes(files).filter(({ mode }) => mode !== undefined)) {
      const colors = indexTokens(scope.files);
      const border = colors.get('border.default');
      assert.ok(border, `border.default is missing in ${scope.mode} mode`);
      for (const fill of ['page', 'surface', 'surface-highlighted'].map((role) => `background.${role}`)) {
        assert.notEqual(border.value, colors.get(fill)?.value, `invisible on ${fill} in ${scope.mode} mode`);
      }
    }
  });

  test('"Text on a colour" matches the tokens', () => {
    for (const [scale, blackUpTo, whiteFrom] of table('Text on a colour')) {
      assert.equal(blackUpTo, readable(scale, BLACK).at(-1), `${scale}: black text, last step`);
      assert.equal(whiteFrom, readable(scale, WHITE)[0], `${scale}: white text, first step`);
    }
  });

  test('"A colour as text" matches the tokens', () => {
    for (const [scale, onLight, onDark] of table('A colour as text')) {
      assert.equal(onLight, readable(scale, color('color.gray.50'))[0], `${scale} on gray.50, first step`);
      assert.equal(onDark, readable(scale, color('color.gray.950')).at(-1), `${scale} on gray.950, last step`);
    }
  });
});

/** The cells of a Markdown table row, without their padding. */
const cells = (line: string) =>
  line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim());

/** The cells of every table row of a Markdown text that starts with code. */
const rows = (markdown: string) =>
  markdown
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map(cells);

/** Every body row of the table whose first column is `header`, whatever its cells hold. */
function tableRows(markdown: string, header: string): string[][] {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => cells(line)[0] === header);
  assert.ok(start >= 0, `no table with a "${header}" column`);
  const end = lines.findIndex((line, i) => i > start && !line.startsWith('|'));
  return lines.slice(start + 2, end === -1 ? undefined : end).map(cells);
}

const semantic = (mode: Mode) => files.filter((file) => file.mode === mode).flatMap(flatten);
const isDimension = (token: Token) => token.type === 'dimension';

/**
 * A reference as the docs write it, in code: `` `gray.50` `` for a colour primitive, without its
 * `color.` prefix; `` `space.400` `` or `` `shadow.100` `` for the others, which keep theirs.
 */
const primitive = (value: unknown) => `\`${String(value).replace(/^\{(?:color\.)?(.+)\}$/, '$1')}\``;

/** A dimension as the docs write it: `16 px`. */
function size(value: unknown): string {
  assert.ok(isDimensionValue(value), `${String(value)} is not a dimension`);
  return `${value.value} ${value.unit}`;
}

/** The text of a Markdown document under one `## ` heading. */
function under(markdown: string, heading: string): string {
  const part = markdown.split(/^## /m).find((text) => text.startsWith(heading));
  assert.ok(part, `section "${heading}" not found`);
  return part;
}

const primitiveTokens = files.filter((file) => file.layer === 'primitives').flatMap(flatten);
const root = (token: Token) => token.path.split('.')[0] ?? '';

/** The scales of space, corners, sizes and lines; the other primitives but colours and shadows set text. */
const LENGTHS = ['space', 'radius', 'size', 'stroke'];
const lengths = primitiveTokens.filter((token) => LENGTHS.includes(root(token)));
const numbered = primitiveTokens.filter((token) => !['color', 'shadow'].includes(root(token)));
const textPrimitives = numbered.filter((token) => !LENGTHS.includes(root(token)));

/** A typography primitive as the README writes it: `Inter, system-ui`, `14 px` or `1.5`. */
function textValue(token: Token): string {
  if (isDimensionValue(token.value)) return size(token.value);
  if (token.type === 'fontFamily' && isFontFamilyValue(token.value)) return [token.value].flat().join(', ');
  return String(token.value);
}

/** The properties of a text style, in the order of the README's columns. */
const STYLE_COLUMNS: TypographyProperty[] = ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'letterSpacing'];

/** A text style as the README writes it: its five steps, then its size and line height in px. */
function styleRow(token: Token): (string | undefined)[] {
  const style = token.value;
  assert.ok(isTypographyValue(style), `${token.path} is not a text style`);
  const target = (key: TypographyProperty) => index.get(referencePath(String(style[key])));
  const steps = STYLE_COLUMNS.map((key) => `\`${target(key)?.path.split('.')[1]}\``);
  const fontSize = target('fontSize')?.value;
  assert.ok(isDimensionValue(fontSize), `${token.path} has no size`);
  const line = fontSize.value * Number(target('lineHeight')?.value);
  return [`\`${token.path}\``, ...steps, `${fontSize.value} / ${line}`, token.description];
}

/**
 * A shadow as the README writes it: each layer's x, y, blur and spread in px, then its colour,
 * named after the opaque colour primitive of the same hex, and its opacity.
 */
function layersText(value: unknown): string {
  assert.ok(isShadowValue(value), 'not a shadow');
  const named = (layer: ShadowLayer) =>
    primitiveTokens.find(
      (token) => isColorValue(token.value) && isOpaque(token.value) && token.value.hex === layer.color.hex,
    );
  return shadowLayers(value)
    .map((layer) => {
      const { offsetX, offsetY, blur, spread, color: paint, inset } = layer as ShadowLayer;
      const name = named(layer as ShadowLayer)?.path.replace(/^color\./, '') ?? paint.hex;
      const opacity = `${Math.round((paint.alpha ?? 1) * 1000) / 10}%`;
      const geometry = [offsetX, offsetY, blur, spread].map((dimension) => dimension.value).join(' ');
      return `\`${geometry}\` ${name} ${opacity}${inset ? ' inset' : ''}`;
    })
    .join(', ');
}

describe('token lists', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const naming = readFileSync(new URL('../docs/naming.md', import.meta.url), 'utf8');

  test('README.md lists every semantic colour and shadow, with its primitives and its use', () => {
    const dark = new Map(semantic('dark').map((token) => [token.path, token.value]));
    // Colours and shadows: the semantic tokens that may point to another primitive in dark mode.
    const expected = semantic('light')
      .filter((token) => token.type === 'color' || token.type === 'shadow')
      .map((token) => [
        `\`${token.path}\``,
        primitive(token.value),
        primitive(dark.get(token.path)),
        token.description,
      ]);
    const listed = ['Semantic colours', 'Semantic shadows']
      .flatMap((heading) => rows(under(readme, heading)))
      .filter(([first]) => first?.includes('.'));
    assert.deepEqual(listed, expected);
  });

  test('a semantic token has the same description in both modes', () => {
    const uses = (mode: Mode) => semantic(mode).map((token) => [token.path, token.description]);
    assert.deepEqual(uses('dark'), uses('light'));
  });

  test('README.md lists every colour primitive, with its hex', () => {
    const colours = under(readme, 'Colour primitives');
    const header = colours.split('\n').find((line) => line.startsWith('| Step'));
    const scales = [...(header ?? '').matchAll(/`(color\.\w+)`/g)].map(([, scale]) => scale ?? '');
    const listed = new Map(
      rows(colours)
        .filter(([first]) => /^`\d+`$/.test(first ?? ''))
        .flatMap(([step, ...cells]) =>
          cells.map((cell, i): [string, string] => [`${scales[i]}.${step?.slice(1, -1)}`, cell.slice(1, -1)]),
        ),
    );
    for (const [, path, hex] of colours.matchAll(/`(color\.[a-z]+(?:-[a-z]+)*)` is `(#\w{6})`/g)) {
      listed.set(path ?? '', hex ?? '');
    }
    const colors = primitiveTokens.filter((token) => token.type === 'color');
    const expected = new Map(colors.map((token) => [token.path, color(token.path).hex]));
    assert.deepEqual([...listed].sort(), [...expected].sort());
  });

  test('README.md lists every shadow primitive, with its layers and its description', () => {
    const shadows = primitiveTokens.filter((token) => token.type === 'shadow');
    assert.ok(shadows.length > 0, 'no shadow primitive');
    const expected = shadows.map((token) => [`\`${token.path}\``, layersText(token.value), token.description]);
    assert.deepEqual(rows(under(readme, 'Shadow primitives')), expected);
  });

  test('README.md lists every padding, spacing, corner, size and border-width token, with its primitive and its use', () => {
    const tokens = semantic('light').filter(isDimension);
    const expected = tokens.map((token) => [`\`${token.path}\``, primitive(token.value), token.description]);
    const listed = ['Spacing and corners', 'Sizes', 'Border widths'].flatMap((heading) => rows(under(readme, heading)));
    assert.deepEqual(listed.sort(), expected.sort());
  });

  test('README.md lists every space, radius, size and stroke primitive, with its value', () => {
    const expected = lengths.map((token) => [`\`${token.path}\``, size(token.value)]);
    const listed = ['Space and radius primitives', 'Size primitives', 'Stroke primitives'].flatMap((heading) =>
      rows(under(readme, heading)),
    );
    assert.deepEqual(listed.sort(), expected.sort());
  });

  test('README.md lists every text style, with its primitives, its size in px and its use', () => {
    const expected = semantic('light')
      .filter((token) => token.type === 'typography')
      .map(styleRow);
    assert.ok(expected.length > 0, 'no text style');
    assert.deepEqual(rows(under(readme, 'Typography\n')), expected);
  });

  test('README.md lists every typography primitive, with its value', () => {
    const expected = textPrimitives.map((token) => [`\`${token.path}\``, textValue(token)]);
    assert.deepEqual(rows(under(readme, 'Typography primitives')).sort(), expected.sort());
  });

  test('a text style in Barlow Condensed is a display, a heading or a label, set in capitals', () => {
    for (const token of semantic('light').filter((token) => token.type === 'typography')) {
      const { fontFamily } = token.value as Record<string, unknown>;
      const capitals = /^typography\.(display|heading|label)\b/.test(token.path);
      assert.equal(fontFamily === '{font-family.barlow-condensed}', capitals, token.path);
    }
  });

  test('a strong text style is the style it is named after, with more weight', () => {
    for (const mode of MODES) {
      const styles = new Map(semantic(mode).map((token) => [token.path, token.value as Record<string, unknown>]));
      const strong = [...styles].filter(([path]) => path.startsWith('typography.') && path.endsWith('-strong'));
      assert.ok(strong.length > 0, 'no strong text style');
      for (const [path, value] of strong) {
        const base = styles.get(path.replace(/-strong$/, ''));
        assert.ok(base, `${path} has no base style`);
        assert.deepEqual({ ...value, fontWeight: base['fontWeight'] }, base, path);
        const weight = (style: Record<string, unknown>) =>
          Number(index.get(referencePath(String(style['fontWeight'])))?.value);
        assert.ok(weight(value) > weight(base), `${path} is no heavier than its base style`);
      }
    }
  });

  test('docs/naming.md lists every semantic role', () => {
    const listed = rows(under(naming, 'Semantic paths')).flatMap(([family, , roles]) =>
      [...(roles ?? '').matchAll(/`([^`]+)`/g)].map(([, role]) => `${family?.slice(1, -1)}.${role}`),
    );
    assert.deepEqual(
      listed.sort(),
      semantic('light')
        .map((token) => token.path)
        .sort(),
    );
  });

  test('docs/naming.md lists every step that is not a colour or a shadow, and nothing else', () => {
    const listed = tableRows(under(naming, 'Primitive paths'), 'Scale').flatMap(([scale, steps]) =>
      [...(steps ?? '').matchAll(/`([^`]+)`/g)].map(([, step]) => `${scale?.replaceAll('`', '')}.${step}`),
    );
    assert.deepEqual(listed.sort(), numbered.map((token) => token.path).sort());
  });
});

describe('contrast pairs', () => {
  test('exist in both modes, so that none is skipped', () => {
    for (const scope of scopes(files)) {
      const modeIndex = indexTokens(scope.files);
      for (const pair of CONTRAST_PAIRS) {
        assert.notEqual(
          pairContrast(modeIndex, pair),
          undefined,
          `${pair.foreground} on ${pair.background} in ${scope.mode}`,
        );
      }
    }
  });

  test('cover every content token', () => {
    const paired = new Set(CONTRAST_PAIRS.map((pair) => pair.foreground));
    for (const { path } of semantic('light').filter((token) => token.path.startsWith('content.'))) {
      assert.ok(paired.has(path), `${path} has no contrast pair`);
    }
  });
});
