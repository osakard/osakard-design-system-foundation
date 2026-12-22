import { isObject } from './tokens.ts';

/**
 * The five properties of a DTCG 2025.10 `typography` value, all required, each with the primitive
 * scale it points to and the type of that scale.
 */
export const TYPOGRAPHY_PROPERTIES = {
  fontFamily: { scale: 'font-family', type: 'fontFamily' },
  fontSize: { scale: 'font-size', type: 'dimension' },
  fontWeight: { scale: 'font-weight', type: 'fontWeight' },
  letterSpacing: { scale: 'letter-spacing', type: 'dimension' },
  lineHeight: { scale: 'line-height', type: 'number' },
} as const;

export type TypographyProperty = keyof typeof TYPOGRAPHY_PROPERTIES;

export const TYPOGRAPHY_KEYS = Object.keys(TYPOGRAPHY_PROPERTIES) as TypographyProperty[];

/** The root of the line-height scale, whose steps are ratios: step `N` is `N` / 100. */
export const LINE_HEIGHT_SCALE = TYPOGRAPHY_PROPERTIES.lineHeight.scale;

/** A font family `$value`: one name, or a list of names, the preferred one first. */
export function isFontFamilyValue(value: unknown): value is string | string[] {
  const names = Array.isArray(value) ? value : [value];
  return names.length > 0 && names.every((name) => typeof name === 'string' && name.trim() !== '');
}

/** A `typography` value with its five properties and no other, whatever they hold. */
export function isTypographyValue(value: unknown): value is Record<TypographyProperty, unknown> {
  return (
    isObject(value) &&
    TYPOGRAPHY_KEYS.every((key) => key in value) &&
    Object.keys(value).every((key) => key in TYPOGRAPHY_PROPERTIES)
  );
}
