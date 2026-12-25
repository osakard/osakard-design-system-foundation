import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  checkColors,
  checkContrast,
  checkDimensions,
  checkDuplicates,
  checkLayers,
  checkModes,
  checkNames,
  checkResolver,
  checkScales,
  checkSchema,
  checkShadows,
  checkTypes,
  checkTypography,
  checkUnsupported,
  type Issue,
  validate,
} from '../src/rules.ts';
import { file, grayScale, oklch, px, semanticFile } from './helpers.ts';

const veil = { $value: { colorSpace: 'oklch', components: [0, 0, 'none'], alpha: 0.5, hex: '#000000' } };

const primitives = file('primitives', {
  color: { $type: 'color', black: oklch(0, 0, 'none', '#000000'), 'black-translucent': veil, gray: grayScale() },
});

const semantic = (json: Record<string, unknown>) => semanticFile('light', json);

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

  test('lets light and dark declare the same path, once each', () => {
    const role = (target: string) => ({ content: { $type: 'color', primary: { $value: target } } });
    const light = semanticFile('light', role('{color.black}'));
    const dark = semanticFile('dark', role('{color.gray.50}'));
    assert.deepEqual(checkDuplicates([primitives, light, dark]), []);
    const again = semanticFile('light', role('{color.black}'), 'again');
    assert.deepEqual(messages(checkDuplicates([primitives, light, dark, again])), [
      'content.primary: is already declared in tokens/semantic/light/test.tokens.json',
    ]);
  });

  test('reports a clash between primitives once, not once per mode', () => {
    const other = file(
      'primitives',
      { color: { $type: 'color', black: oklch(0, 0, 'none', '#000000') } },
      'tokens/primitives/b.tokens.json',
    );
    const light = semanticFile('light', { content: { $type: 'color', primary: { $value: '{color.black}' } } });
    const dark = semanticFile('dark', { content: { $type: 'color', primary: { $value: '{color.black}' } } });
    assert.equal(checkDuplicates([primitives, other, light, dark]).length, 1);
  });

  test('rejects a semantic token named like a primitive', () => {
    const clash = semanticFile('light', { color: { $type: 'color', black: { $value: '{color.gray.50}' } } });
    assert.deepEqual(messages(checkDuplicates([primitives, clash])), [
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

  test('rejects a scale step with a leading zero, but accepts 0', () => {
    const issues = checkNames([
      file('primitives', { space: { $type: 'dimension', '0': px(0), '050': px(2), '0400': px(16) } }),
    ]);
    assert.deepEqual(messages(issues), [
      'space.050: "050" is a scale step with a leading zero: write 50',
      'space.0400: "0400" is a scale step with a leading zero: write 400',
    ]);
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
      { space: { $type: 'dimension', '100': { $value: { value: 4, unit: 'px' } } } },
      'tokens/primitives/space.tokens.json',
    );
    const roles = semantic({
      gap: { $type: 'dimension', small: { $value: '{space.100}' } },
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

  test('rejects an alpha outside 0 to 1', () => {
    const value = { colorSpace: 'oklch', components: [0, 0, 'none'], alpha: 1.5, hex: '#000000' };
    const issues = checkColors([file('primitives', { color: { $type: 'color', veil: { $value: value } } })]);
    assert.deepEqual(messages(issues), ['color.veil: has an alpha of 1.5; alpha goes from 0 to 1']);
  });
});

/** A dimension value in px, without the token around it. */
const length = (value: number) => ({ value, unit: 'px' });

/** One shadow layer of translucent black. */
const layer = (alpha: number, x: number, y: number, blur: number, spread: number) => ({
  color: { colorSpace: 'oklch', components: [0, 0, 'none'], alpha, hex: '#000000' },
  offsetX: length(x),
  offsetY: length(y),
  blur: length(blur),
  spread: length(spread),
});

const shadows = (tokens: Record<string, unknown>) =>
  file('primitives', { shadow: { $type: 'shadow', ...tokens } }, 'tokens/primitives/shadow.tokens.json');

describe('shadows', () => {
  test('accepts an array of layers, a single layer and a negative spread', () => {
    const issues = checkShadows([
      shadows({
        200: { $value: [layer(0.16, 0, 12, 24, -4), layer(0.1, 0, 4, 8, -2)] },
        inner: { $value: { ...layer(0.1, 0, 1, 2, 0), inset: true } },
      }),
    ]);
    assert.deepEqual(issues, []);
  });

  test('leaves a semantic reference to the layers rule', () => {
    const roles = semantic({ shadow: { $type: 'shadow', low: { $value: '{shadow.100}' } } });
    assert.deepEqual(checkShadows([roles]), []);
  });

  test('holds the colour of each layer to the rules of a colour token', () => {
    const issues = checkShadows([
      shadows({
        100: {
          $value: [
            { ...layer(0.1, 0, 1, 3, 0), color: { colorSpace: 'srgb', components: [0, 0, 0], hex: '#000000' } },
            { ...layer(0.06, 0, 1, 2, 0), color: '{color.black}' },
            { ...layer(1.2, 0, 1, 2, 0) },
            { ...layer(0.1, 0, 1, 2, 0), color: { colorSpace: 'oklch', components: [0, 0, 'none'], alpha: 0.1 } },
          ],
        },
      }),
    ]);
    assert.deepEqual(messages(issues), [
      'shadow.100: layer 1: color is written in srgb; colours are written in oklch',
      'shadow.100: layer 2: color is not a DTCG colour object (colorSpace, three components, optional alpha and hex)',
      'shadow.100: layer 3: color has an alpha of 1.2; alpha goes from 0 to 1',
      'shadow.100: layer 4: color has no hex fallback (expected #000000)',
    ]);
  });

  test('rejects a dimension that is not in px, malformed, or a negative blur', () => {
    const issues = checkShadows([
      shadows({
        100: {
          $value: [
            { ...layer(0.1, 0, 1, 3, 0), offsetY: { value: 0.1, unit: 'rem' } },
            { ...layer(0.1, 0, 1, 3, 0), spread: 2 },
            layer(0.1, 0, 1, -3, 0),
          ],
        },
      }),
    ]);
    assert.deepEqual(messages(issues), [
      'shadow.100: layer 1: offsetY is in rem; shadows are written in px',
      'shadow.100: layer 2: spread is not a DTCG dimension (a number value and a unit)',
      'shadow.100: layer 3: blur is -3px; a blur is never negative',
    ]);
  });

  test('rejects an empty array, a layer that is not an object, an unknown property and a wrong inset', () => {
    const issues = checkShadows([
      shadows({
        none: { $value: [] },
        ref: { $value: ['{shadow.100}'] },
        odd: { $value: { ...layer(0.1, 0, 1, 3, 0), opacity: 0.5, inset: 'yes' } },
      }),
    ]);
    assert.deepEqual(messages(issues), [
      'shadow.none: has no layer: a shadow holds one shadow object or an array of them',
      'shadow.ref: layer 1 is not a shadow object (color, offsetX, offsetY, blur, spread, optional inset)',
      'shadow.odd: the shadow has an unknown property, opacity',
      'shadow.odd: the shadow: inset is neither true nor false',
    ]);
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

  test('leaves out a single token, translucent or not', () => {
    const issues = checkScales([
      file('primitives', {
        color: { $type: 'color', black: oklch(0, 0, 'none', '#000000'), 'black-translucent': veil },
      }),
    ]);
    assert.deepEqual(issues, []);
  });

  test('rejects a step lighter than the one before', () => {
    const gray = grayScale();
    gray['600'] = oklch(0.6, 0, 'none', '#7f7f7f');
    const issues = checkScales([file('primitives', { color: { $type: 'color', gray } })]);
    assert.deepEqual(messages(issues), ['color.gray.600: is not darker than color.gray.500']);
  });
});

describe('dimensions', () => {
  test('accepts px values, and the steps of a known scale that hold their value', () => {
    const issues = checkDimensions([
      file('primitives', {
        space: { $type: 'dimension', '0': px(0), '50': px(2), '100': px(4), '400': px(16), '1600': px(64) },
        radius: { $type: 'dimension', '100': px(4), '150': px(6), full: px(9999) },
        unknown: { $type: 'dimension', '100': px(40) },
      }),
    ]);
    assert.deepEqual(issues, []);
  });

  test('rejects a dimension that is not a DTCG dimension object', () => {
    const issues = checkDimensions([
      file('primitives', { radius: { $type: 'dimension', '100': { $value: '4px' }, '400': { $value: 16 } } }),
    ]);
    assert.deepEqual(messages(issues), [
      'radius.100: is not a DTCG dimension object (a number and a unit)',
      'radius.400: is not a DTCG dimension object (a number and a unit)',
    ]);
  });

  test('rejects a unit other than px, and a negative value', () => {
    const issues = checkDimensions([
      file('primitives', {
        radius: { $type: 'dimension', '100': px(0.25, 'rem'), full: px(-8) },
        space: { $type: 'dimension', '100': px(-1), hairline: px(-0.5) },
      }),
    ]);
    assert.deepEqual(messages(issues), [
      'radius.100: is in rem; dimensions are written in px',
      'radius.full: is -8 px; a dimension is never negative',
      'space.100: is -1 px; a dimension is never negative',
      'space.hairline: is -0.5 px; a dimension is never negative',
    ]);
  });

  test('rejects a space or radius step that does not hold its value', () => {
    const issues = checkDimensions([
      file('primitives', {
        space: { $type: 'dimension', '200': px(8), '300': px(10), '4': px(16) },
        radius: { $type: 'dimension', '200': px(4) },
      }),
    ]);
    assert.deepEqual(messages(issues), [
      'space.4: is 16 px; step 4 is 4 / 100 × 4 px, so 0.16 px',
      'space.300: is 10 px; step 300 is 300 / 100 × 4 px, so 12 px',
      'radius.200: is 4 px; step 200 is 200 / 100 × 4 px, so 8 px',
    ]);
  });

  test('accepts stroke steps below 100 that hold their value', () => {
    const issues = checkDimensions([file('primitives', { stroke: { $type: 'dimension', '25': px(1), '50': px(2) } })]);
    assert.deepEqual(issues, []);
  });

  test('rejects a stroke step that does not hold its value', () => {
    const issues = checkDimensions([file('primitives', { stroke: { $type: 'dimension', '25': px(2), '50': px(1) } })]);
    assert.deepEqual(messages(issues), [
      'stroke.25: is 2 px; step 25 is 25 / 100 × 4 px, so 1 px',
      'stroke.50: is 1 px; step 50 is 50 / 100 × 4 px, so 2 px',
    ]);
  });

  test('checks the steps of the size scale', () => {
    const issues = checkDimensions([
      file('primitives', { size: { $type: 'dimension', '700': px(28), '1000': px(44) } }),
    ]);
    assert.deepEqual(messages(issues), ['size.1000: is 44 px; step 1000 is 1000 / 100 × 4 px, so 40 px']);
  });

  test('checks the steps of a scale only, not the tokens of a nested group', () => {
    const issues = checkDimensions([file('primitives', { space: { $type: 'dimension', inset: { '100': px(10) } } })]);
    assert.deepEqual(issues, []);
  });

  test('leaves references to the layers rule', () => {
    const padding = semantic({ padding: { $type: 'dimension', small: { $value: '{space.200}' } } });
    assert.deepEqual(checkDimensions([padding]), []);
  });

  test('is reported by validate() for a primitive', () => {
    const issues = validate([file('primitives', { space: { $type: 'dimension', '100': px(5) } })]);
    assert.deepEqual(issues, [
      {
        rule: 'dimension',
        file: 'tokens/primitives/test.tokens.json',
        path: 'space.100',
        message: 'is 5 px; step 100 is 100 / 100 × 4 px, so 4 px',
      },
    ]);
  });
});

const textScales = (json: Record<string, unknown> = {}) =>
  file(
    'primitives',
    {
      'font-family': { $type: 'fontFamily', inter: { $value: ['Inter', 'sans-serif'] } },
      'font-size': { $type: 'dimension', '400': px(16) },
      'font-weight': { $type: 'fontWeight', regular: { $value: 400 } },
      'letter-spacing': { $type: 'dimension', normal: px(0), wide: px(0.5) },
      'line-height': { $type: 'number', '150': { $value: 1.5 } },
      space: { $type: 'dimension', '400': px(16) },
      ...json,
    },
    'tokens/primitives/typography.tokens.json',
  );

const STYLE = {
  fontFamily: '{font-family.inter}',
  fontSize: '{font-size.400}',
  fontWeight: '{font-weight.regular}',
  letterSpacing: '{letter-spacing.normal}',
  lineHeight: '{line-height.150}',
};

/** A semantic file with one text style, `typography.body`. */
const text = (value: unknown, mode: 'light' | 'dark' = 'light') =>
  semanticFile(mode, { typography: { $type: 'typography', body: { $value: value } } });

describe('typography', () => {
  test('accepts a style whose five properties point to their own scales', () => {
    const files = [textScales(), text(STYLE), text(STYLE, 'dark')];
    for (const rule of [checkSchema, checkLayers, checkTypography, checkDimensions, checkModes]) {
      assert.deepEqual(rule(files), []);
    }
  });

  test('rejects a missing and an unknown property', () => {
    const { lineHeight, letterSpacing, ...rest } = STYLE;
    assert.deepEqual(messages(checkTypography([text({ ...rest, textCase: 'uppercase' })])), [
      'typography.body: has no letterSpacing, lineHeight',
      'typography.body: has an unknown property, textCase',
    ]);
  });

  test('rejects a style that is not an object, or that is a primitive', () => {
    assert.deepEqual(messages(checkTypography([text('16px Inter')])), [
      'typography.body: is not a DTCG typography object (fontFamily, fontSize, fontWeight, letterSpacing, lineHeight)',
    ]);
    const primitive = textScales({ body: { $type: 'typography', $value: STYLE } });
    assert.deepEqual(messages(checkTypography([primitive])), ['body: is a text style, so it is a semantic token']);
  });

  test('rejects a raw value, a missing target, a wrong type and a wrong scale in a style', () => {
    const value = {
      fontFamily: 'Inter',
      fontSize: '{space.400}',
      fontWeight: '{font-size.400}',
      letterSpacing: '{letter-spacing.tight}',
      lineHeight: 1.5,
    };
    assert.deepEqual(messages(checkLayers([textScales(), text(value)])), [
      'typography.body: fontFamily holds a raw value; it points to a font-family primitive',
      'typography.body: fontSize points to space.400, not to a font-size primitive',
      'typography.body: fontWeight is a fontWeight token but resolves through font-size.400, a dimension token',
      'typography.body: letterSpacing points to letter-spacing.tight, which does not exist',
      'typography.body: lineHeight holds a raw value; it points to a line-height primitive',
    ]);
  });

  test('checks the scale of the primitive a chain of references ends on', () => {
    const size = (target: string) =>
      semanticFile('light', {
        size: { $type: 'dimension', body: { $value: target } },
        typography: { $type: 'typography', body: { $value: { ...STYLE, fontSize: '{size.body}' } } },
      });
    assert.deepEqual(checkLayers([textScales(), size('{font-size.400}')]), []);
    assert.deepEqual(messages(checkLayers([textScales(), size('{space.400}')])), [
      'typography.body: fontSize points to space.400, not to a font-size primitive',
    ]);
  });

  test('rejects a style that points to another style', () => {
    const roles = semanticFile('light', {
      typography: { $type: 'typography', body: { $value: STYLE }, note: { $value: '{typography.body}' } },
    });
    assert.deepEqual(messages(checkLayers([textScales(), roles])), [
      'typography.note: resolves to typography.body, which is not a primitive',
    ]);
  });

  test('accepts the same style with its properties in another order in dark mode', () => {
    const reversed = Object.fromEntries(Object.entries(STYLE).reverse());
    assert.deepEqual(checkModes([text(STYLE), text(reversed, 'dark')]), []);
  });

  test('rejects a malformed family, weight or line height', () => {
    const issues = checkTypography([
      textScales({
        'font-family': { $type: 'fontFamily', inter: { $value: [] }, barlow: { $value: ['Barlow', ''] } },
        'font-weight': {
          $type: 'fontWeight',
          regular: { $value: 0 },
          bold: { $value: '700' },
          heavy: { $value: 1001 },
        },
        'line-height': { $type: 'number', '125': { $value: 1.3 }, tight: { $value: 0 } },
      }),
    ]);
    assert.deepEqual(messages(issues), [
      'font-family.inter: is not a font name or a list of font names',
      'font-family.barlow: is not a font name or a list of font names',
      'font-weight.regular: is not a font weight, a number from 1 to 1000',
      'font-weight.bold: is not a font weight, a number from 1 to 1000',
      'font-weight.heavy: is not a font weight, a number from 1 to 1000',
      'line-height.125: is 1.3; step 125 is 125 / 100, so 1.25',
      'line-height.tight: is not a line height, a ratio above 0',
    ]);
  });

  test('rejects a font-size step that does not hold its value', () => {
    const issues = checkDimensions([textScales({ 'font-size': { $type: 'dimension', '350': px(15) } })]);
    assert.deepEqual(messages(issues), ['font-size.350: is 15 px; step 350 is 350 / 100 × 4 px, so 14 px']);
  });

  test('rejects a style that changes with the mode', () => {
    const dark = text({ ...STYLE, letterSpacing: '{letter-spacing.wide}' }, 'dark');
    const issues = checkModes([text(STYLE), dark]);
    assert.equal(issues.length, 1);
    assert.match(issues[0]?.message ?? '', /only colours and shadows change with the mode$/);
  });

  test('is reported by validate()', () => {
    const issues = validate([textScales({ 'line-height': { $type: 'number', '150': { $value: 1.4 } } })]);
    assert.deepEqual(
      issues.map((issue) => issue.rule),
      ['typography'],
    );
  });
});

/** A semantic file of one mode, holding the given colour roles. */
const roles = (mode: 'light' | 'dark', values: Record<string, Record<string, string>>) =>
  semanticFile(
    mode,
    Object.fromEntries(
      Object.entries(values).map(([family, tokens]) => [
        family,
        {
          $type: 'color',
          ...Object.fromEntries(Object.entries(tokens).map(([role, target]) => [role, { $value: target }])),
        },
      ]),
    ),
  );

describe('modes', () => {
  test('accepts light and dark declaring the same tokens', () => {
    const light = roles('light', { content: { primary: '{color.black}' } });
    const dark = roles('dark', { content: { primary: '{color.gray.50}' } });
    assert.deepEqual(checkModes([primitives, light, dark]), []);
  });

  test('has nothing to check before any semantic token exists', () => {
    assert.deepEqual(checkModes([primitives]), []);
  });

  test('rejects a token declared in one mode only, either way', () => {
    const light = roles('light', { content: { primary: '{color.black}', secondary: '{color.gray.600}' } });
    const dark = roles('dark', { content: { primary: '{color.gray.50}' }, border: { focus: '{color.gray.500}' } });
    assert.deepEqual(messages(checkModes([primitives, light, dark])), [
      'content.secondary: is declared in light mode, not in dark',
      'border.focus: is declared in dark mode, not in light',
    ]);
  });

  test('rejects a mode without any token', () => {
    const light = roles('light', { content: { primary: '{color.black}' } });
    assert.deepEqual(checkModes([primitives, light]), [
      { rule: 'modes', file: 'tokens/semantic/dark/', message: 'declares no semantic token' },
    ]);
  });

  test('accepts a dimension token that points to the same primitive in both modes', () => {
    const corner = { corner: { $type: 'dimension', small: { $value: '{radius.100}' } } };
    const light = roles('light', { content: { primary: '{color.black}' } });
    const dark = roles('dark', { content: { primary: '{color.gray.50}' } });
    const files = [
      primitives,
      light,
      dark,
      semanticFile('light', corner, 'corner'),
      semanticFile('dark', corner, 'corner'),
    ];
    assert.deepEqual(checkModes(files), []);
  });

  test('rejects a dimension token that changes with the mode', () => {
    const padding = (step: string) => ({ padding: { $type: 'dimension', small: { $value: `{space.${step}}` } } });
    const light = semanticFile('light', padding('200'));
    const dark = semanticFile('dark', padding('400'));
    assert.deepEqual(messages(checkModes([light, dark])), [
      'padding.small: points to {space.200} in light, {space.400} in dark; only colours and shadows change with the mode',
    ]);
  });

  test('shows a raw value as JSON, not as [object Object]', () => {
    const light = semanticFile('light', { padding: { $type: 'dimension', small: { $value: '{space.200}' } } });
    const dark = semanticFile('dark', { padding: { $type: 'dimension', small: px(8) } });
    assert.deepEqual(messages(checkModes([light, dark])), [
      'padding.small: points to {space.200} in light, {"value":8,"unit":"px"} in dark; only colours and shadows change with the mode',
    ]);
  });

  test('accepts a shadow token that points to another primitive in dark mode', () => {
    const shadow = (step: string) => ({ shadow: { $type: 'shadow', low: { $value: `{shadow.${step}}` } } });
    const light = semanticFile('light', shadow('100'));
    const dark = semanticFile('dark', shadow('300'));
    assert.deepEqual(checkModes([light, dark]), []);
  });

  test('rejects a token whose type differs between modes', () => {
    const light = roles('light', { content: { primary: '{color.black}' } });
    const dark = semanticFile('dark', { content: { primary: { $type: 'dimension', $value: '{color.black}' } } });
    assert.deepEqual(messages(checkModes([primitives, light, dark])), [
      'content.primary: is a color token in light, a dimension token in dark',
    ]);
  });
});

describe('contrast', () => {
  test('accepts pairs that reach their minimum in every mode', () => {
    const light = roles('light', { content: { primary: '{color.gray.950}' }, background: { page: '{color.gray.50}' } });
    const dark = roles('dark', { content: { primary: '{color.gray.50}' }, background: { page: '{color.gray.950}' } });
    assert.deepEqual(checkContrast([primitives, light, dark]), []);
  });

  test('names the pair, the ratio and the mode that fails', () => {
    const light = roles('light', { content: { primary: '{color.gray.950}' }, background: { page: '{color.gray.50}' } });
    const dark = roles('dark', { content: { primary: '{color.gray.600}' }, background: { page: '{color.gray.950}' } });
    assert.deepEqual(messages(checkContrast([primitives, light, dark])), [
      'content.primary: on background.page gives 2.6:1 in dark mode, below 4.5:1',
    ]);
  });

  test('holds borders that carry meaning to 3:1, not 4.5:1', () => {
    const mode = (name: 'light' | 'dark') =>
      roles(name, { border: { strong: '{color.gray.500}' }, background: { page: '{color.gray.50}' } });
    assert.deepEqual(checkContrast([primitives, mode('light'), mode('dark')]), []);
    const faint = (name: 'light' | 'dark') =>
      roles(name, { border: { strong: '{color.gray.300}' }, background: { page: '{color.gray.50}' } });
    assert.equal(checkContrast([primitives, faint('light'), faint('dark')]).length, 2);
  });

  test('holds the two bands of the focus ring to 9:1', () => {
    const ring = (name: 'light' | 'dark', inner: string) =>
      roles(name, { border: { focus: '{color.gray.50}', 'focus-inner': inner } });
    const dark = ring('dark', '{color.gray.950}');
    assert.deepEqual(checkContrast([primitives, ring('light', '{color.gray.950}'), dark]), []);
    assert.deepEqual(messages(checkContrast([primitives, ring('light', '{color.gray.600}'), dark])), [
      'border.focus: on border.focus-inner gives 7.0:1 in light mode, below 9:1',
    ]);
  });

  test('refuses a translucent token in a pair, whose contrast depends on what lies under it', () => {
    const mode = (name: 'light' | 'dark') =>
      roles(name, { content: { primary: '{color.gray.950}' }, background: { page: '{color.black-translucent}' } });
    assert.deepEqual(messages(checkContrast([primitives, mode('light'), mode('dark')])), [
      'content.primary: on background.page: background.page is translucent in light mode, so its contrast depends on what lies under it',
      'content.primary: on background.page: background.page is translucent in dark mode, so its contrast depends on what lies under it',
    ]);
  });

  test('skips a pair when one of its tokens is missing', () => {
    const light = roles('light', { content: { primary: '{color.gray.400}' } });
    const dark = roles('dark', { content: { primary: '{color.gray.400}' } });
    assert.deepEqual(checkContrast([primitives, light, dark]), []);
  });
});

describe('resolver', () => {
  const light = roles('light', { content: { primary: '{color.black}' } });
  const dark = roles('dark', { content: { primary: '{color.gray.50}' } });
  const valid = () => ({
    version: '2025.10',
    sets: { primitives: { sources: [{ $ref: 'primitives/test.tokens.json' }] } },
    modifiers: {
      mode: {
        contexts: {
          light: [{ $ref: 'semantic/light/test.tokens.json' }],
          dark: [{ $ref: 'semantic/dark/test.tokens.json' }],
        },
        default: 'light',
      },
    },
    resolutionOrder: [{ $ref: '#/sets/primitives' }, { $ref: '#/modifiers/mode' }],
  });
  const resolver = (json: Record<string, unknown>) => ({ path: 'tokens/osakard.resolver.json', json });

  test('accepts a resolver that matches the token files', () => {
    assert.deepEqual(checkResolver([primitives, light, dark], resolver(valid())), []);
  });

  test('is not needed before any semantic token exists', () => {
    assert.deepEqual(checkResolver([primitives], undefined), []);
  });

  test('is required once semantic tokens exist', () => {
    assert.deepEqual(messages(checkResolver([primitives, light, dark], undefined)), [
      ': has semantic tokens but no resolver document',
    ]);
  });

  test('rejects a wrong version, a missing file, a wrong default and a wrong order', () => {
    const json = valid();
    json.version = '2025-11-01';
    json.modifiers.mode.contexts.dark = [];
    json.modifiers.mode.default = 'dark';
    json.resolutionOrder.reverse();
    assert.deepEqual(
      checkResolver([primitives, light, dark], resolver(json)).map((issue) => issue.path),
      ['version', 'modifiers.mode.contexts.dark', 'modifiers.mode.default', 'resolutionOrder'],
    );
  });

  test('rejects a set or a modifier it does not expect', () => {
    const json: Record<string, unknown> = valid();
    json['sets'] = { ...(json['sets'] as object), extra: { sources: [] } };
    json['modifiers'] = { ...(json['modifiers'] as object), density: { contexts: {} } };
    assert.deepEqual(
      checkResolver([primitives, light, dark], resolver(json)).map((issue) => issue.path),
      ['sets', 'modifiers'],
    );
  });
});
