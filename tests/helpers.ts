import type { Layer, Mode, TokenFile } from '../src/tokens.ts';

/** An in-memory token file, for rules that need a fixture. */
export function file(
  layer: Layer,
  json: Record<string, unknown>,
  path = `tokens/${layer}/test.tokens.json`,
  mode?: Mode,
): TokenFile {
  return { path, layer, ...(mode && { mode }), json };
}

/** An in-memory semantic file of one mode. */
export function semanticFile(mode: Mode, json: Record<string, unknown>, name = 'test'): TokenFile {
  return file('semantic', json, `tokens/semantic/${mode}/${name}.tokens.json`, mode);
}

/** A colour token in OKLCH, with its hex fallback. */
export function oklch(l: number, c: number, h: number | 'none', hex: string) {
  return { $value: { colorSpace: 'oklch', components: [l, c, h], hex } };
}

/** A dimension token, in px unless another unit is given. */
export function px(value: number, unit = 'px') {
  return { $value: { value, unit } };
}

/** A full, valid gray scale from 50 to 950. */
export function grayScale(): Record<string, unknown> {
  return {
    '50': oklch(0.9821, 0, 'none', '#f9f9f9'),
    '100': oklch(0.955, 0, 'none', '#f0f0f0'),
    '200': oklch(0.9249, 0, 'none', '#e6e6e6'),
    '300': oklch(0.87, 0, 'none', '#d4d4d4'),
    '400': oklch(0.72, 0, 'none', '#a4a4a4'),
    '500': oklch(0.56, 0, 'none', '#747474'),
    '600': oklch(0.45, 0, 'none', '#555555'),
    '700': oklch(0.37, 0, 'none', '#404040'),
    '800': oklch(0.27, 0, 'none', '#262626'),
    '900': oklch(0.205, 0, 'none', '#171717'),
    '950': oklch(0.145, 0, 'none', '#0a0a0a'),
  };
}
