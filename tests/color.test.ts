import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  contrast,
  formatRatio,
  GAMUT_TOLERANCE,
  grade,
  inSrgbGamut,
  isColorValue,
  isOpaque,
  lightness,
  toHex,
  type ColorValue,
} from '../src/color.ts';

const black: ColorValue = { colorSpace: 'oklch', components: [0, 0, 'none'] };
const white: ColorValue = { colorSpace: 'oklch', components: [1, 0, 'none'] };
const gold: ColorValue = { colorSpace: 'oklch', components: [0.9045, 0.1526, 95.16] };

describe('isColorValue', () => {
  test('accepts a DTCG colour object', () => {
    assert.ok(isColorValue(gold));
    assert.ok(isColorValue({ ...gold, alpha: 0.5, hex: '#ffde59' }));
  });

  test('rejects malformed values', () => {
    assert.ok(!isColorValue('#ffde59'));
    assert.ok(!isColorValue({ colorSpace: 'oklch', components: [0.9, 0.1] }));
    assert.ok(!isColorValue({ colorSpace: 'cmyk', components: [0, 0, 0] }));
    assert.ok(!isColorValue({ colorSpace: 'oklch', components: [0.9, '0.1', 95] }));
  });
});

describe('isOpaque', () => {
  test('reads a missing alpha as opaque', () => {
    assert.ok(isOpaque(gold));
    assert.ok(isOpaque({ ...gold, alpha: 1 }));
    assert.ok(!isOpaque({ ...black, alpha: 0.5 }));
  });
});

describe('toHex', () => {
  test('converts OKLCH to the 6-digit lowercase hex fallback', () => {
    assert.equal(toHex(gold), '#ffde59');
    assert.equal(toHex(black), '#000000');
    assert.equal(toHex(white), '#ffffff');
  });

  test('accepts the none keyword for a powerless hue', () => {
    assert.equal(toHex({ colorSpace: 'oklch', components: [0.9821, 0, 'none'] }), '#f9f9f9');
  });

  test('leaves alpha out of the fallback', () => {
    assert.equal(toHex({ ...gold, alpha: 0.5 }), '#ffde59');
  });

  test('handles every DTCG colour space, including those Color.js names differently', () => {
    assert.equal(toHex({ colorSpace: 'srgb', components: [1, 0, 1] }), '#ff00ff');
    assert.equal(toHex({ colorSpace: 'display-p3', components: [0, 0, 0] }), '#000000');
    assert.equal(toHex({ colorSpace: 'a98-rgb', components: [1, 1, 1] }), '#ffffff');
    assert.equal(toHex({ colorSpace: 'prophoto-rgb', components: [0, 0, 0] }), '#000000');
  });
});

describe('inSrgbGamut', () => {
  test('accepts sRGB colours and rejects wider ones', () => {
    assert.ok(inSrgbGamut(gold));
    assert.ok(!inSrgbGamut({ colorSpace: 'oklch', components: [0.7, 0.4, 150] }));
  });

  test('tolerates half an 8-bit step, no more', () => {
    const justInside = 1 + GAMUT_TOLERANCE * 0.9;
    const justOutside = 1 + GAMUT_TOLERANCE * 1.5;
    assert.ok(inSrgbGamut({ colorSpace: 'srgb', components: [justInside, 0, 0] }));
    assert.ok(!inSrgbGamut({ colorSpace: 'srgb', components: [justOutside, 0, 0] }));
  });
});

describe('contrast', () => {
  test('computes WCAG 2.1 ratios', () => {
    assert.equal(Math.round(contrast(black, white)), 21);
    assert.equal(contrast(gold, gold), 1);
  });

  test('ignores alpha, so translucent colours are checked with isOpaque first', () => {
    assert.equal(contrast({ ...black, alpha: 0.5 }, white), contrast(black, white));
  });

  test('grades ratios', () => {
    assert.equal(grade(4.5), 'AA');
    assert.equal(grade(4.49), 'AA large');
    assert.equal(grade(2.99), 'fails AA');
  });

  test('never displays a failing ratio as a passing one', () => {
    assert.equal(formatRatio(4.494), '4.4');
    assert.equal(formatRatio(4.5), '4.5');
    assert.equal(formatRatio(21), '21.0');
    assert.equal(formatRatio(20.999999999), '21.0');
  });
});

describe('lightness', () => {
  test('reads OKLCH lightness', () => {
    assert.equal(Number(lightness(gold).toFixed(4)), 0.9045);
  });
});
