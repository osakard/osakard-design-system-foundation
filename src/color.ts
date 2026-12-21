import Color from 'colorjs.io';

/** A colour `$value` as defined by the DTCG Color Module 2025.10. */
export interface ColorValue {
  colorSpace: string;
  components: (number | 'none')[];
  alpha?: number;
  hex?: string;
}

/** The colour space every colour of this repository is written in. */
export const AUTHORING_SPACE = 'oklch';

/** WCAG 2.1 contrast thresholds. */
export const AA_NORMAL_TEXT = 4.5;
export const AA_LARGE_TEXT = 3;

/** DTCG colour space identifiers, mapped to their Color.js names. */
const COLOR_SPACES: Record<string, string> = {
  srgb: 'srgb',
  'srgb-linear': 'srgb-linear',
  hsl: 'hsl',
  hwb: 'hwb',
  lab: 'lab',
  lch: 'lch',
  oklab: 'oklab',
  oklch: 'oklch',
  'display-p3': 'p3',
  'a98-rgb': 'a98rgb',
  'prophoto-rgb': 'prophoto',
  rec2020: 'rec2020',
  'xyz-d65': 'xyz-d65',
  'xyz-d50': 'xyz-d50',
};

/** Whether a value is a well-formed DTCG colour: a known space and three components. */
export function isColorValue(value: unknown): value is ColorValue {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<ColorValue>;
  return (
    typeof candidate.colorSpace === 'string' &&
    candidate.colorSpace in COLOR_SPACES &&
    Array.isArray(candidate.components) &&
    candidate.components.length === 3 &&
    candidate.components.every((component) => component === 'none' || typeof component === 'number') &&
    (candidate.alpha === undefined || typeof candidate.alpha === 'number')
  );
}

/**
 * Whether a colour is fully opaque. A translucent colour has no contrast of its own: what lies
 * under it decides what shows.
 */
export function isOpaque(value: ColorValue): boolean {
  return (value.alpha ?? 1) >= 1;
}

/** A Color.js object for a token value; the `none` keyword becomes a powerless component. */
export function toColor(value: ColorValue): Color {
  const space = COLOR_SPACES[value.colorSpace];
  if (!space) throw new Error(`Unknown DTCG colour space: ${value.colorSpace}`);
  const coords = value.components.map((component) => (component === 'none' ? null : component)) as [
    number | null,
    number | null,
    number | null,
  ];
  return new Color(space, coords, value.alpha ?? 1);
}

/**
 * The colour in 6-digit lowercase CSS hex, the form the DTCG `hex` fallback requires.
 * The fallback never carries alpha: `alpha` holds it.
 */
export function toHex(value: ColorValue): string {
  const opaque = toColor(value).to('srgb');
  opaque.alpha = 1;
  return opaque.toString({ format: 'hex', collapse: false }).toLowerCase();
}

/**
 * Half an 8-bit step. Components are rounded to 4 decimals, so a colour sitting on the sRGB edge
 * (a channel at 0 or 255) can land a hair outside it; within half a step it still maps to the
 * same 8-bit value, so it counts as in gamut.
 */
export const GAMUT_TOLERANCE = 0.5 / 255;

/** Whether the colour can be shown in sRGB without visible clipping. */
export function inSrgbGamut(value: ColorValue): boolean {
  const channels = toColor(value).to('srgb').coords;
  return channels.every((channel) => {
    const component = channel ?? 0;
    return component >= -GAMUT_TOLERANCE && component <= 1 + GAMUT_TOLERANCE;
  });
}

/** OKLCH lightness, from 0 (black) to 1 (white). */
export function lightness(value: ColorValue): number {
  return toColor(value).to('oklch').coords[0] ?? 0;
}

/** WCAG 2.1 contrast ratio between two colours, from 1 to 21. Alpha is ignored: see isOpaque. */
export function contrast(a: ColorValue, b: ColorValue): number {
  return toColor(a).contrast(toColor(b), 'WCAG21');
}

/** The WCAG 2.1 grade of a text contrast ratio. */
export function grade(ratio: number): 'AA' | 'AA large' | 'fails AA' {
  if (ratio >= AA_NORMAL_TEXT) return 'AA';
  if (ratio >= AA_LARGE_TEXT) return 'AA large';
  return 'fails AA';
}

/** A ratio for display, rounded down so that a failing ratio never reads as a passing one. */
export function formatRatio(ratio: number): string {
  // Six decimals first absorb float noise, so 21 (computed as 20.99999…) still reads 21.0.
  return (Math.floor(Number((ratio * 10).toFixed(6))) / 10).toFixed(1);
}
