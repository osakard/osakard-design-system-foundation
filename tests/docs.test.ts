import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'node:test';
import { AA_NORMAL_TEXT, contrast, isColorValue, type ColorValue } from '../src/color.ts';
import { SCALE_STEPS } from '../src/rules.ts';
import { indexTokens, loadTokenFiles } from '../src/tokens.ts';

const index = indexTokens(loadTokenFiles(fileURLToPath(new URL('..', import.meta.url))));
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
  test('every step reaches AA with black or white text', () => {
    for (const token of index.values()) {
      if (!isColorValue(token.value)) continue;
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
