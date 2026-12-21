import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'node:test';
import { AA_NORMAL_TEXT, contrast, isColorValue, isOpaque, type ColorValue } from '../src/color.ts';
import { CONTRAST_PAIRS, pairContrast, SCALE_STEPS } from '../src/rules.ts';
import { flatten, indexTokens, loadTokenFiles, scopes, type Mode } from '../src/tokens.ts';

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

/** The cells of every table row of a Markdown text, without their padding. */
const rows = (markdown: string) =>
  markdown
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );

const semantic = (mode: Mode) => files.filter((file) => file.mode === mode).flatMap(flatten);

describe('token lists', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

  test('README.md lists every semantic token, with its primitives and its use', () => {
    const dark = new Map(semantic('dark').map((token) => [token.path, token.value]));
    const primitive = (value: unknown) => `\`${String(value).replace(/^\{color\.(.+)\}$/, '$1')}\``;
    const expected = semantic('light').map((token) => [
      `\`${token.path}\``,
      primitive(token.value),
      primitive(dark.get(token.path)),
      token.description,
    ]);
    const listed = rows(readme).filter(([first]) => first?.includes('.'));
    assert.deepEqual(listed, expected);
  });

  test('a semantic token has the same description in both modes', () => {
    const uses = (mode: Mode) => semantic(mode).map((token) => [token.path, token.description]);
    assert.deepEqual(uses('dark'), uses('light'));
  });

  test('README.md lists every primitive, with its hex', () => {
    const header = readme.split('\n').find((line) => line.startsWith('| Step'));
    const scales = [...(header ?? '').matchAll(/`(color\.\w+)`/g)].map(([, scale]) => scale ?? '');
    const listed = new Map(
      rows(readme)
        .filter(([first]) => /^`\d+`$/.test(first ?? ''))
        .flatMap(([step, ...cells]) =>
          cells.map((cell, i): [string, string] => [`${scales[i]}.${step?.slice(1, -1)}`, cell.slice(1, -1)]),
        ),
    );
    for (const [, path, hex] of readme.matchAll(/`(color\.[a-z]+(?:-[a-z]+)*)` is `(#\w{6})`/g)) {
      listed.set(path ?? '', hex ?? '');
    }
    const primitives = files.filter((file) => file.layer === 'primitives').flatMap(flatten);
    const expected = new Map(primitives.map((token) => [token.path, color(token.path).hex]));
    assert.deepEqual([...listed].sort(), [...expected].sort());
  });

  test('docs/naming.md lists every semantic role', () => {
    const naming = readFileSync(new URL('../docs/naming.md', import.meta.url), 'utf8');
    const section = naming.split(/^## /m).find((part) => part.startsWith('Semantic paths')) ?? '';
    const listed = rows(section).flatMap(([family, , roles]) =>
      [...(roles ?? '').matchAll(/`([^`]+)`/g)].map(([, role]) => `${family?.slice(1, -1)}.${role}`),
    );
    assert.deepEqual(
      listed,
      semantic('light').map((token) => token.path),
    );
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
