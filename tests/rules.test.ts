import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  checkColors,
  checkDuplicates,
  checkLayers,
  checkNames,
  checkScales,
  checkSchema,
  checkTypes,
  checkUnsupported,
  type Issue,
} from '../src/rules.ts';
import { file, grayScale, oklch } from './helpers.ts';

const primitives = file('primitives', {
  color: { $type: 'color', black: oklch(0, 0, 'none', '#000000'), gray: grayScale() },
});

const semantic = (json: Record<string, unknown>) => file('semantic', json, 'tokens/semantic/test.tokens.json');

const messages = (issues: Issue[]) => issues.map((issue) => `${issue.path ?? ''}: ${issue.message}`);

describe('schema', () => {
  test('accepts valid DTCG 2025.10 tokens', () => {
    assert.deepEqual(checkSchema([primitives]), []);
  });

  test('names the field of an unknown colour space', () => {
    const value = { colorSpace: 'cmyk', components: [0, 0, 0, 1] };
    const issues = checkSchema([file('primitives', { color: { black: { $type: 'color', $value: value } } })]);
    assert.equal(issues.length, 1);
    assert.match(issues[0]?.message ?? '', /^\/color\/black\/\$value\/colorSpace must be equal to one of the allowed/);
  });

  test('rejects a hex fallback with an alpha channel', () => {
    const value = { colorSpace: 'srgb', components: [0, 0, 0], hex: '#00000080' };
    const issues = checkSchema([file('primitives', { color: { black: { $type: 'color', $value: value } } })]);
    assert.deepEqual(
      issues.map((issue) => issue.message),
      ['/color/black/$value/hex must match pattern "^#[0-9a-fA-F]{6}$"'],
    );
  });

  test('caps the number of errors reported per file', () => {
    const bad = { $type: 'color', $value: { colorSpace: 'cmyk', components: [0, 0, 0] } };
    const color = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name) => [name, bad]));
    const issues = checkSchema([file('primitives', { color })]);
    assert.equal(issues.length, 6);
    assert.equal(issues[5]?.message, 'and 2 more schema errors');
  });
});

describe('unsupported', () => {
  test('refuses $extends and $ref instead of ignoring them', () => {
    const issues = checkUnsupported([
      file('primitives', {
        color: { $type: 'color', $extends: '{base}', ink: { $value: { $ref: '#/color/black/$value' } } },
      }),
    ]);
    assert.deepEqual(messages(issues), [
      'color: $extends is not supported here: declare the tokens',
      'color.ink: $ref is not supported here: use a {curly.brace} reference',
    ]);
  });
});

describe('types', () => {
  test('accepts a $type inherited from a group', () => {
    assert.deepEqual(checkTypes([primitives]), []);
  });

  test('rejects a token without any $type', () => {
    const issues = checkTypes([file('primitives', { color: { black: oklch(0, 0, 'none', '#000000') } })]);
    assert.deepEqual(messages(issues), ['color.black: has no $type: set it on the token or on a parent group']);
  });
});

describe('duplicates', () => {
  test('rejects the same path declared in two files', () => {
    const other = file(
      'primitives',
      { color: { $type: 'color', black: oklch(1, 0, 'none', '#ffffff') } },
      'tokens/primitives/b.tokens.json',
    );
    assert.deepEqual(messages(checkDuplicates([primitives, other])), [
      'color.black: is already declared in tokens/primitives/test.tokens.json',
    ]);
  });
});

describe('naming', () => {
  test('accepts kebab-case names and scale steps', () => {
    assert.deepEqual(
      checkNames([primitives, semantic({ status: { 'new-feature': { $type: 'color', $value: '{color.black}' } } })]),
      [],
    );
  });

  test('rejects camelCase, snake_case and uppercase', () => {
    const issues = checkNames([
      file('primitives', {
        color: {
          $type: 'color',
          darkGray: oklch(0, 0, 'none', '#000000'),
          light_gray: oklch(1, 0, 'none', '#ffffff'),
          Black: oklch(0, 0, 'none', '#000000'),
        },
      }),
    ]);
    assert.deepEqual(
      issues.map((issue) => issue.path),
      ['color.darkGray', 'color.light_gray', 'color.Black'],
    );
  });
});

describe('layers', () => {
  test('accepts semantic references to primitives, directly or through another semantic token', () => {
    const roles = semantic({
      content: { $type: 'color', primary: { $value: '{color.black}' }, body: { $value: '{content.primary}' } },
    });
    assert.deepEqual(checkLayers([primitives, roles]), []);
  });

  test('rejects a reference in a primitive', () => {
    const issues = checkLayers([
      file('primitives', {
        color: { $type: 'color', black: oklch(0, 0, 'none', '#000000'), ink: { $value: '{color.black}' } },
      }),
    ]);
    assert.deepEqual(messages(issues), ['color.ink: is a primitive, so it holds a raw value, not a reference']);
  });

  test('rejects a raw value in a semantic token', () => {
    const roles = semantic({ content: { $type: 'color', primary: oklch(0, 0, 'none', '#000000') } });
    assert.deepEqual(messages(checkLayers([primitives, roles])), [
      'content.primary: is a semantic token, so it points to a primitive, never to a raw value',
    ]);
  });

  test('rejects a reference to a missing token', () => {
    const roles = semantic({ content: { $type: 'color', primary: { $value: '{color.ink}' } } });
    assert.deepEqual(messages(checkLayers([primitives, roles])), [
      'content.primary: points to color.ink, which does not exist',
    ]);
  });

  test('rejects a reference cycle', () => {
    const roles = semantic({ content: { $type: 'color', a: { $value: '{content.b}' }, b: { $value: '{content.a}' } } });
    assert.deepEqual(messages(checkLayers([primitives, roles])), [
      'content.a: reference cycle: content.a → content.b → content.a',
      'content.b: reference cycle: content.b → content.a → content.b',
    ]);
  });

  test('rejects a type mismatch anywhere along the chain', () => {
    const space = file(
      'primitives',
      { space: { $type: 'dimension', '4': { $value: { value: 4, unit: 'px' } } } },
      'tokens/primitives/space.tokens.json',
    );
    const roles = semantic({
      gap: { $type: 'dimension', small: { $value: '{space.4}' } },
      content: { $type: 'color', primary: { $value: '{gap.small}' } },
    });
    assert.deepEqual(messages(checkLayers([space, roles])), [
      'content.primary: is a color token but resolves through gap.small, a dimension token',
    ]);
  });
});

describe('colors', () => {
  test('accepts exact hex fallbacks', () => {
    assert.deepEqual(checkColors([primitives]), []);
  });

  test('rejects a colour written as a bare hex string', () => {
    const issues = checkColors([file('primitives', { color: { $type: 'color', black: { $value: '#000000' } } })]);
    assert.deepEqual(messages(issues), [
      'color.black: is not a DTCG colour object (colorSpace, three components, optional alpha and hex)',
    ]);
  });

  test('rejects a colour not written in OKLCH', () => {
    const value = { colorSpace: 'srgb', components: [0, 0, 0], hex: '#000000' };
    const issues = checkColors([file('primitives', { color: { $type: 'color', black: { $value: value } } })]);
    assert.deepEqual(messages(issues), ['color.black: is written in srgb; colours are written in oklch']);
  });

  test('rejects a missing or wrong hex fallback', () => {
    const issues = checkColors([
      file('primitives', {
        color: {
          $type: 'color',
          black: { $value: { colorSpace: 'oklch', components: [0, 0, 'none'] } },
          white: oklch(1, 0, 'none', '#fefefe'),
        },
      }),
    ]);
    assert.deepEqual(messages(issues), [
      'color.black: has no hex fallback (expected #000000)',
      'color.white: hex fallback #fefefe does not match #ffffff',
    ]);
  });

  test('accepts a translucent colour with its opaque hex fallback', () => {
    const value = { colorSpace: 'oklch', components: [0, 0, 'none'], alpha: 0.5, hex: '#000000' };
    assert.deepEqual(checkColors([file('primitives', { color: { $type: 'color', veil: { $value: value } } })]), []);
  });

  test('rejects a colour outside sRGB', () => {
    const issues = checkColors([
      file('primitives', { color: { $type: 'color', neon: oklch(0.7, 0.4, 150, '#00ff00') } }),
    ]);
    assert.deepEqual(messages(issues), ['color.neon: is outside the sRGB gamut']);
  });
});

describe('scales', () => {
  test('accepts a complete scale that darkens step by step', () => {
    assert.deepEqual(checkScales([primitives]), []);
  });

  test('rejects a missing step', () => {
    const gray = grayScale();
    delete gray['950'];
    const issues = checkScales([file('primitives', { color: { $type: 'color', gray } })]);
    assert.deepEqual(messages(issues), ['color.gray: missing 950']);
  });

  test('rejects an unknown step', () => {
    const gray = { ...grayScale(), '25': oklch(0.99, 0, 'none', '#fcfcfc') };
    const issues = checkScales([file('primitives', { color: { $type: 'color', gray } })]);
    assert.deepEqual(messages(issues), ['color.gray: unknown 25']);
  });

  test('rejects a step lighter than the one before', () => {
    const gray = grayScale();
    gray['600'] = oklch(0.6, 0, 'none', '#7f7f7f');
    const issues = checkScales([file('primitives', { color: { $type: 'color', gray } })]);
    assert.deepEqual(messages(issues), ['color.gray.600: is not darker than color.gray.500']);
  });
});
