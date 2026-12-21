import { isColorValue, type ColorValue } from './color.ts';
import { isObject } from './tokens.ts';

/** A `dimension` value as defined by the DTCG Format Module 2025.10: a number and its unit. */
export interface Dimension {
  value: number;
  unit: string;
}

/** One layer of a `shadow` value, as defined by the DTCG Format Module 2025.10. */
export interface ShadowLayer {
  color: ColorValue;
  offsetX: Dimension;
  offsetY: Dimension;
  blur: Dimension;
  spread: Dimension;
  inset?: boolean;
}

/** The unit every dimension of this repository is written in. */
export const DIMENSION_UNIT = 'px';

/** The dimensions of a shadow layer, in the order CSS writes them. */
export const SHADOW_DIMENSIONS = ['offsetX', 'offsetY', 'blur', 'spread'] as const;

/** Every property a shadow layer may hold. */
export const SHADOW_PROPERTIES = ['color', ...SHADOW_DIMENSIONS, 'inset'];

/** Whether a value is a well-formed DTCG dimension: a finite number and a unit. */
export function isDimension(value: unknown): value is Dimension {
  return (
    isObject(value) &&
    typeof value['value'] === 'number' &&
    Number.isFinite(value['value']) &&
    typeof value['unit'] === 'string'
  );
}

/** The layers of a shadow value: DTCG allows one shadow object or an array of them. */
export function shadowLayers(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [value];
}

/** Whether a value is a well-formed shadow layer, with a literal colour and literal dimensions. */
export function isShadowLayer(value: unknown): value is ShadowLayer {
  return (
    isObject(value) &&
    Object.keys(value).every((key) => SHADOW_PROPERTIES.includes(key)) &&
    isColorValue(value['color']) &&
    SHADOW_DIMENSIONS.every((key) => isDimension(value[key])) &&
    (value['inset'] === undefined || typeof value['inset'] === 'boolean')
  );
}

/** Whether a value is a well-formed shadow: one layer, or a non-empty array of layers. */
export function isShadowValue(value: unknown): value is ShadowLayer | ShadowLayer[] {
  const layers = shadowLayers(value);
  return layers.length > 0 && layers.every(isShadowLayer);
}
