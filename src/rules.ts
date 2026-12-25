import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { Ajv, type ErrorObject, type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import {
  AUTHORING_SPACE,
  contrast,
  formatRatio,
  inSrgbGamut,
  isColorValue,
  isOpaque,
  lightness,
  toHex,
  type ColorValue,
} from './color.ts';
import { SHADOW_DIMENSIONS, SHADOW_PROPERTIES, shadowLayers } from './shadow.ts';
import {
  DIMENSION_UNIT,
  flatten,
  indexTokens,
  isDimensionValue,
  isObject,
  isReference,
  MODES,
  resolve,
  resolveChain,
  scopes,
  type Mode,
  type ResolverFile,
  type Token,
  type TokenFile,
} from './tokens.ts';
import {
  isFontFamilyValue,
  LINE_HEIGHT_SCALE,
  TYPOGRAPHY_KEYS,
  TYPOGRAPHY_PROPERTIES,
  type TypographyProperty,
} from './typography.ts';

/** One problem found in the token files. */
export interface Issue {
  rule: string;
  file: string;
  /** Dot path of the token or group, when the problem has one. */
  path?: string;
  message: string;
}

/** The steps of every colour scale, lightest first. */
export const SCALE_STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];

/** The scales whose numeric steps hold their value: step `N` is `N` / 100 × 4 px. */
export const DIMENSION_SCALES = ['space', 'radius', 'size', 'stroke', 'font-size'];

/** The value of step 100 of a dimension scale, in px: `space.100` is 4 px, `space.400` 16 px. */
export const STEP_100 = 4;

/** The value in px of a numeric step of a dimension scale: `400` gives 16. */
export const stepValue = (step: string) => (Number(step) * STEP_100) / 100;

/** Group and token names: kebab-case words, or a scale step. */
const NAME = /^(?:[a-z][a-z0-9]*(?:-[a-z0-9]+)*|\d+)$/;

/** Schema errors reported per file before the rest is summed up. */
const MAX_SCHEMA_ISSUES = 5;

const SCHEMA_PATH = new URL('../schemas/dtcg/2025.10/format.json', import.meta.url);

let schemaValidator: ValidateFunction | undefined;

function validator(): ValidateFunction {
  if (!schemaValidator) {
    const ajv = new Ajv({ allErrors: true, strict: false });
    addFormats.default(ajv);
    schemaValidator = ajv.compile(JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')) as object);
  }
  return schemaValidator;
}

/**
 * The schema tries every token type in turn (`oneOf`), so one mistake yields dozens of errors.
 * Keeps the deepest ones: those that point inside the offending value, not at its ancestors.
 */
function deepestErrors(errors: ErrorObject[]): string[] {
  const paths = errors.map((error) => error.instancePath);
  const deepest = errors.filter(
    (error) => !paths.some((path) => path !== error.instancePath && path.startsWith(`${error.instancePath}/`)),
  );
  // At one path, the alternatives that did not apply (`oneOf`, or "must be object" from the
  // reference branch) only add noise next to the error that names the actual mistake.
  const generic = new Set(['oneOf', 'anyOf', 'type']);
  const specific = deepest.filter(
    (error) =>
      !generic.has(error.keyword) ||
      !deepest.some((other) => other.instancePath === error.instancePath && !generic.has(other.keyword)),
  );
  const messages = specific.map((error) => {
    const allowed = (error.params as { allowedValues?: unknown[] }).allowedValues;
    const detail = allowed ? ` (${allowed.join(', ')})` : '';
    return `${error.instancePath || '/'} ${error.message ?? 'is invalid'}${detail}`;
  });
  return [...new Set(messages)];
}

/** Every file matches the official DTCG 2025.10 JSON Schema. */
export function checkSchema(files: TokenFile[]): Issue[] {
  const validate = validator();
  return files.flatMap((file) => {
    if (validate(file.json)) return [];
    const messages = deepestErrors(validate.errors ?? []);
    const shown = messages.slice(0, MAX_SCHEMA_ISSUES).map((message) => ({ rule: 'schema', file: file.path, message }));
    const hidden = messages.length - shown.length;
    return hidden > 0
      ? [...shown, { rule: 'schema', file: file.path, message: `and ${hidden} more schema errors` }]
      : shown;
  });
}

/**
 * Features of DTCG 2025.10 this repository does not use yet: group `$extends` and JSON Pointer
 * `$ref` references. They are refused rather than silently ignored.
 */
export function checkUnsupported(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  const walk = (node: unknown, path: string[], file: string) => {
    if (Array.isArray(node)) {
      node.forEach((item) => walk(item, path, file));
      return;
    }
    if (!isObject(node)) return;
    const at = { file, ...(path.length > 0 && { path: path.join('.') }) };
    if ('$extends' in node) {
      issues.push({ rule: 'unsupported', ...at, message: '$extends is not supported here: declare the tokens' });
    }
    if ('$ref' in node) {
      issues.push({ rule: 'unsupported', ...at, message: '$ref is not supported here: use a {curly.brace} reference' });
    }
    for (const [key, child] of Object.entries(node)) {
      walk(child, key.startsWith('$') ? path : [...path, key], file);
    }
  };
  for (const file of files) walk(file.json, [], file.path);
  return issues;
}

/** Every token has a `$type`, its own or one inherited from a group, as DTCG requires. */
export function checkTypes(files: TokenFile[]): Issue[] {
  return files.flatMap((file) =>
    flatten(file)
      .filter((token) => token.type === undefined)
      .map((token) => ({
        rule: 'type',
        file: token.file,
        path: token.path,
        message: 'has no $type: set it on the token or on a parent group',
      })),
  );
}

/**
 * A token path is declared once in each mode: across the primitive files, and between them and
 * the semantic files of a mode. Light and dark declare the same paths, which is the point.
 */
export function checkDuplicates(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  scopes(files).forEach((scope, i) => {
    const first = new Map<string, string>();
    for (const file of scope.files) {
      for (const token of flatten(file)) {
        const earlier = first.get(token.path);
        if (earlier === undefined) first.set(token.path, token.file);
        // A clash between primitives shows in every mode: report it once.
        else if (token.mode !== undefined || i === 0) {
          issues.push({
            rule: 'duplicate',
            file: token.file,
            path: token.path,
            message: `is already declared in ${earlier}`,
          });
        }
      }
    }
  });
  return issues;
}

/** Group and token names are kebab-case, or a scale step without a leading zero. */
export function checkNames(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  const walk = (node: Record<string, unknown>, path: string[], file: string) => {
    if ('$value' in node) return;
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith('$')) continue;
      const childPath = [...path, key];
      if (!NAME.test(key)) {
        issues.push({
          rule: 'naming',
          file,
          path: childPath.join('.'),
          message: `"${key}" is neither kebab-case nor a scale step`,
        });
      } else if (/^0\d/.test(key)) {
        issues.push({
          rule: 'naming',
          file,
          path: childPath.join('.'),
          message: `"${key}" is a scale step with a leading zero: write ${String(Number(key))}`,
        });
      }
      if (isObject(child)) walk(child, childPath, file);
    }
  };
  for (const file of files) walk(file.json, [], file.path);
  return issues;
}

/**
 * What is wrong with the reference a token holds, or undefined when nothing is: it resolves,
 * without a cycle, to a primitive, through tokens of its own type.
 */
function referenceProblem(index: Map<string, Token>, token: Token): string | undefined {
  let chain;
  try {
    chain = resolveChain(index, token);
  } catch (error) {
    return (error as Error).message;
  }
  const target = chain[chain.length - 1] as Token;
  if (target.layer !== 'primitives') return `resolves to ${target.path}, which is not a primitive`;
  const mismatch = chain.find((link) => link.type && token.type && link.type !== token.type);
  return mismatch && `is a ${token.type} token but resolves through ${mismatch.path}, a ${mismatch.type} token`;
}

/**
 * What is wrong with the references of a typography style. Each property points to a step of its
 * own scale: `space.400` and `font-size.400` are both dimensions, but only one is a text size.
 */
function styleProblems(index: Map<string, Token>, token: Token, style: Record<string, unknown>): string[] {
  return TYPOGRAPHY_KEYS.filter((key) => key in style).flatMap((key: TypographyProperty) => {
    const { scale, type } = TYPOGRAPHY_PROPERTIES[key];
    const value = style[key];
    if (!isReference(value)) return [`${key} holds a raw value; it points to a ${scale} primitive`];
    const property = { ...token, path: `${token.path}.${key}`, type, value };
    const problem = referenceProblem(index, property);
    if (problem) return [`${key} ${problem}`];
    const target = resolve(index, property).path;
    return target.startsWith(`${scale}.`) ? [] : [`${key} points to ${target}, not to a ${scale} primitive`];
  });
}

/**
 * Layering: primitives hold raw values only; semantic tokens hold references only, and each one
 * ends on a primitive of the same type. A typography style is an object of references, one per
 * property. References resolve, without cycles.
 */
export function checkLayers(files: TokenFile[]): Issue[] {
  const indexes = new Map(scopes(files).map((scope) => [scope.mode, indexTokens(scope.files)]));
  const issues: Issue[] = [];
  for (const file of files) {
    const index = indexes.get(file.mode) ?? indexTokens(files.filter((f) => f.layer === 'primitives'));
    for (const token of flatten(file)) {
      const report = (message: string) => issues.push({ rule: 'layers', file: token.file, path: token.path, message });
      const reference = isReference(token.value);
      if (token.layer === 'primitives') {
        if (reference) report('is a primitive, so it holds a raw value, not a reference');
      } else if (reference) {
        const problem = referenceProblem(index, token);
        if (problem) report(problem);
      } else if (token.type === 'typography' && isObject(token.value)) {
        styleProblems(index, token, token.value).forEach(report);
      } else {
        report('is a semantic token, so it points to a primitive, never to a raw value');
      }
    }
  }
  return issues;
}

/**
 * What is wrong with a literal colour, or undefined when nothing is: it must be a well-formed DTCG
 * colour object, written in OKLCH, with an alpha from 0 to 1, in the sRGB gamut, with an exact
 * 6-digit `hex` fallback. Shared by colour tokens and the colours inside shadows.
 */
function colorProblem(value: unknown): string | undefined {
  if (!isColorValue(value)) {
    return 'is not a DTCG colour object (colorSpace, three components, optional alpha and hex)';
  }
  if (value.colorSpace !== AUTHORING_SPACE) {
    return `is written in ${value.colorSpace}; colours are written in ${AUTHORING_SPACE}`;
  }
  if (value.alpha !== undefined && (value.alpha < 0 || value.alpha > 1)) {
    return `has an alpha of ${value.alpha}; alpha goes from 0 to 1`;
  }
  if (!inSrgbGamut(value)) return 'is outside the sRGB gamut';
  const expected = toHex(value);
  if (value.hex === undefined) return `has no hex fallback (expected ${expected})`;
  if (value.hex !== expected) return `hex fallback ${value.hex} does not match ${expected}`;
  return undefined;
}

/**
 * Every literal colour is a well-formed DTCG colour object, written in OKLCH, with an alpha from 0
 * to 1, in the sRGB gamut, with an exact 6-digit `hex` fallback. The official schema cannot check a
 * value whose `$type` is inherited from a group, hence the shape check here.
 */
export function checkColors(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  for (const file of files) {
    for (const token of flatten(file)) {
      if (token.type !== 'color' || isReference(token.value)) continue;
      const message = colorProblem(token.value);
      if (message) issues.push({ rule: 'color', file: token.file, path: token.path, message });
    }
  }
  return issues;
}

/**
 * Every literal shadow is one shadow object or a non-empty array of them. In each layer, the colour
 * meets the rules of a colour token, every dimension is in px, and the blur is not negative; the
 * spread may be, to pull the shadow in under the element. As for colours, the official schema
 * cannot check a value whose `$type` is inherited from a group.
 */
export function checkShadows(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  for (const file of files) {
    for (const token of flatten(file)) {
      if (token.type !== 'shadow' || isReference(token.value)) continue;
      const report = (message: string) => issues.push({ rule: 'shadow', file: token.file, path: token.path, message });
      const layers = shadowLayers(token.value);
      if (layers.length === 0) {
        report('has no layer: a shadow holds one shadow object or an array of them');
        continue;
      }
      layers.forEach((layer, i) => {
        const where = Array.isArray(token.value) ? `layer ${i + 1}` : 'the shadow';
        if (!isObject(layer)) {
          report(`${where} is not a shadow object (color, offsetX, offsetY, blur, spread, optional inset)`);
          return;
        }
        for (const key of Object.keys(layer).filter((key) => !SHADOW_PROPERTIES.includes(key))) {
          report(`${where} has an unknown property, ${key}`);
        }
        const color = colorProblem(layer['color']);
        if (color) report(`${where}: color ${color}`);
        for (const key of SHADOW_DIMENSIONS) {
          const dimension = layer[key];
          if (!isDimensionValue(dimension)) {
            report(`${where}: ${key} is not a DTCG dimension (a number value and a unit)`);
          } else if (dimension.unit !== DIMENSION_UNIT) {
            report(`${where}: ${key} is in ${dimension.unit}; shadows are written in ${DIMENSION_UNIT}`);
          } else if (key === 'blur' && dimension.value < 0) {
            report(`${where}: blur is ${dimension.value}${DIMENSION_UNIT}; a blur is never negative`);
          }
        }
        if (layer['inset'] !== undefined && typeof layer['inset'] !== 'boolean') {
          report(`${where}: inset is neither true nor false`);
        }
      });
    }
  }
  return issues;
}

/** A colour scale has every step from 50 to 950, each darker than the one before. */
export function checkScales(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  for (const file of files) {
    const groups = new Map<string, Map<string, number>>();
    for (const token of flatten(file)) {
      const step = token.path.split('.').pop() ?? '';
      if (token.type !== 'color' || !/^\d+$/.test(step) || !isColorValue(token.value)) continue;
      const group = token.path.slice(0, -step.length - 1);
      if (!groups.has(group)) groups.set(group, new Map());
      groups.get(group)?.set(step, lightness(token.value));
    }
    for (const [group, steps] of groups) {
      const missing = SCALE_STEPS.filter((step) => !steps.has(step));
      const unknown = [...steps.keys()].filter((step) => !SCALE_STEPS.includes(step));
      if (missing.length > 0 || unknown.length > 0) {
        const parts = [
          missing.length > 0 ? `missing ${missing.join(', ')}` : '',
          unknown.length > 0 ? `unknown ${unknown.join(', ')}` : '',
        ];
        issues.push({ rule: 'scale', file: file.path, path: group, message: parts.filter(Boolean).join('; ') });
        continue;
      }
      for (let i = 1; i < SCALE_STEPS.length; i++) {
        const lighter = SCALE_STEPS[i - 1] as string;
        const darker = SCALE_STEPS[i] as string;
        if ((steps.get(darker) ?? 0) >= (steps.get(lighter) ?? 0)) {
          issues.push({
            rule: 'scale',
            file: file.path,
            path: `${group}.${darker}`,
            message: `is not darker than ${group}.${lighter}`,
          });
        }
      }
    }
  }
  return issues;
}

/**
 * Every literal dimension is a DTCG dimension object in px, never negative, and a numeric step of
 * the scales of DIMENSION_SCALES holds its value: step `N` is `N` / 100 × 4 px, so a step and its
 * value never drift apart. A named step, such as `radius.full`, holds any value. As for colours,
 * the official schema cannot check a value whose `$type` is inherited from a group.
 */
export function checkDimensions(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  for (const file of files) {
    for (const token of flatten(file)) {
      if (token.type !== 'dimension' || isReference(token.value)) continue;
      const at = { file: token.file, path: token.path };
      if (!isDimensionValue(token.value)) {
        issues.push({ rule: 'dimension', ...at, message: 'is not a DTCG dimension object (a number and a unit)' });
        continue;
      }
      const { value, unit } = token.value;
      if (unit !== DIMENSION_UNIT) {
        issues.push({
          rule: 'dimension',
          ...at,
          message: `is in ${unit}; dimensions are written in ${DIMENSION_UNIT}`,
        });
        continue;
      }
      if (value < 0) {
        issues.push({ rule: 'dimension', ...at, message: `is ${value} px; a dimension is never negative` });
        continue;
      }
      const segments = token.path.split('.');
      const [group = '', step = ''] = segments;
      const numericStep = segments.length === 2 && DIMENSION_SCALES.includes(group) && /^\d+$/.test(step);
      if (numericStep && value !== stepValue(step)) {
        issues.push({
          rule: 'dimension',
          ...at,
          message: `is ${value} px; step ${step} is ${step} / 100 × ${STEP_100} px, so ${stepValue(step)} px`,
        });
      }
    }
  }
  return issues;
}

/** What is wrong with the value of a font family, a font weight or a line height, if anything. */
function textProblem(token: Token): string | undefined {
  const { type, value } = token;
  if (type === 'fontFamily' && !isFontFamilyValue(value)) return 'is not a font name or a list of font names';
  if (type === 'fontWeight' && !(typeof value === 'number' && value >= 1 && value <= 1000)) {
    return 'is not a font weight, a number from 1 to 1000';
  }
  const [group, step = ''] = token.path.split('.');
  if (type !== 'number' || group !== LINE_HEIGHT_SCALE) return undefined;
  if (typeof value !== 'number' || value <= 0) return 'is not a line height, a ratio above 0';
  if (/^\d+$/.test(step) && value !== Number(step) / 100) {
    return `is ${value}; step ${step} is ${step} / 100, so ${Number(step) / 100}`;
  }
  return undefined;
}

/**
 * A typography style is a semantic token that holds the five properties DTCG requires and no
 * other. Its primitives are well formed: a font family is a name or a list of names, a weight goes
 * from 1 to 1000, and line-height step `N` is the ratio `N` / 100. As for colours, the official
 * schema cannot check a value whose `$type` is inherited from a group.
 */
export function checkTypography(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  for (const token of files.flatMap(flatten)) {
    if (isReference(token.value)) continue;
    const report = (message: string) =>
      issues.push({ rule: 'typography', file: token.file, path: token.path, message });
    if (token.type !== 'typography') {
      const problem = textProblem(token);
      if (problem) report(problem);
      continue;
    }
    if (token.layer === 'primitives') report('is a text style, so it is a semantic token');
    if (!isObject(token.value)) {
      report(`is not a DTCG typography object (${TYPOGRAPHY_KEYS.join(', ')})`);
      continue;
    }
    const style = token.value;
    const missing = TYPOGRAPHY_KEYS.filter((key) => !(key in style));
    const unknown = Object.keys(style).filter((key) => !(key in TYPOGRAPHY_PROPERTIES));
    if (missing.length > 0) report(`has no ${missing.join(', ')}`);
    if (unknown.length > 0) report(`has an unknown property, ${unknown.join(', ')}`);
  }
  return issues;
}

/** The types of the semantic tokens that may point to another primitive in dark mode. */
const MODE_TYPES = ['color', 'shadow'];

/** A token value as a message shows it: a reference as written, any other value as JSON. */
const shown = (value: unknown) => (isReference(value) ? value : JSON.stringify(value));

/**
 * Light and dark declare the same semantic tokens, with the same types, so a component never
 * meets a token that exists in one mode only. A colour or a shadow may point to another primitive
 * in dark mode; any other token, such as a padding or a text style, holds the same references in both.
 */
export function checkModes(files: TokenFile[]): Issue[] {
  const semantic = files.filter((file) => file.mode !== undefined);
  if (semantic.length === 0) return [];
  const byMode = new Map<Mode, Map<string, Token>>(
    MODES.map((mode) => [
      mode,
      new Map(
        semantic
          .filter((f) => f.mode === mode)
          .flatMap(flatten)
          .map((t) => [t.path, t]),
      ),
    ]),
  );
  const issues: Issue[] = [];
  for (const mode of MODES) {
    const tokens = byMode.get(mode) ?? new Map<string, Token>();
    if (tokens.size === 0) {
      issues.push({ rule: 'modes', file: `tokens/semantic/${mode}/`, message: `declares no semantic token` });
      continue;
    }
    for (const other of MODES) {
      if (other === mode) continue;
      const others = byMode.get(other) ?? new Map<string, Token>();
      if (others.size === 0) continue;
      for (const token of tokens.values()) {
        const twin = others.get(token.path);
        const at = { file: token.file, path: token.path };
        if (!twin) issues.push({ rule: 'modes', ...at, message: `is declared in ${mode} mode, not in ${other}` });
        else if (mode === MODES[0] && twin.type !== token.type) {
          issues.push({
            rule: 'modes',
            ...at,
            message: `is a ${token.type} token in ${mode}, a ${twin.type} token in ${other}`,
          });
        } else if (
          mode === MODES[0] &&
          token.type !== undefined &&
          !MODE_TYPES.includes(token.type) &&
          !isDeepStrictEqual(twin.value, token.value)
        ) {
          issues.push({
            rule: 'modes',
            ...at,
            message: `points to ${shown(token.value)} in ${mode}, ${shown(twin.value)} in ${other}; only colours and shadows change with the mode`,
          });
        }
      }
    }
  }
  return issues;
}

/** WCAG 2.1 minimums: 4.5:1 for text (1.4.3), 3:1 for borders that carry meaning (1.4.11). */
const TEXT = 4.5;
const NON_TEXT = 3;
/**
 * The two bands of the focus ring, against each other (WCAG technique C40). At 9:1 apart, one of
 * them always reaches 3:1 on a solid background, whatever its colour.
 */
const FOCUS_BANDS = 9;
/** The neutral fills that text and meaningful borders sit on. */
const NEUTRALS = ['background.page', 'background.surface', 'background.surface-highlighted'];
const ACCENTS = ['background.accent', 'background.accent-hover', 'background.accent-pressed'];
const DESTRUCTIVES = ['background.destructive', 'background.destructive-hover', 'background.destructive-pressed'];
const STATUSES = ['success', 'warning', 'danger', 'info'];

/** A semantic token, the one it must stand out from, and the minimum contrast. */
export interface ContrastPair {
  foreground: string;
  background: string;
  minimum: number;
}

/**
 * Every pairing the semantic tokens promise. A pair is checked in every mode, as soon as both of
 * its tokens exist.
 */
export const CONTRAST_PAIRS: ContrastPair[] = [
  ...['content.primary', 'content.secondary', ...STATUSES.map((s) => `content.${s}`)].flatMap((foreground) =>
    NEUTRALS.map((background) => ({ foreground, background, minimum: TEXT })),
  ),
  ...ACCENTS.map((background) => ({ foreground: 'content.on-accent', background, minimum: TEXT })),
  ...DESTRUCTIVES.map((background) => ({ foreground: 'content.on-destructive', background, minimum: TEXT })),
  ...STATUSES.flatMap((s) => [
    { foreground: `content.${s}`, background: `background.${s}`, minimum: TEXT },
    { foreground: 'content.primary', background: `background.${s}`, minimum: TEXT },
  ]),
  ...NEUTRALS.map((background) => ({ foreground: 'border.strong', background, minimum: NON_TEXT })),
  { foreground: 'border.focus', background: 'border.focus-inner', minimum: FOCUS_BANDS },
];

/** The final colours of a pair in one mode, or undefined when a token is missing or does not resolve. */
function pairColors(index: Map<string, Token>, pair: ContrastPair): [ColorValue, ColorValue] | undefined {
  const foreground = index.get(pair.foreground);
  const background = index.get(pair.background);
  if (!foreground || !background) return undefined;
  try {
    const a = resolve(index, foreground).value;
    const b = resolve(index, background).value;
    return isColorValue(a) && isColorValue(b) ? [a, b] : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The contrast of a pair in one mode, or undefined when a token is missing, does not resolve, or
 * is translucent: the contrast of a translucent colour depends on what lies under it.
 */
export function pairContrast(index: Map<string, Token>, pair: ContrastPair): number | undefined {
  const colors = pairColors(index, pair);
  return colors?.every(isOpaque) ? contrast(...colors) : undefined;
}

/** Every pair of CONTRAST_PAIRS is opaque and reaches its minimum, in every mode. */
export function checkContrast(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  for (const scope of scopes(files)) {
    if (scope.mode === undefined) continue;
    const index = indexTokens(scope.files);
    for (const pair of CONTRAST_PAIRS) {
      const colors = pairColors(index, pair);
      if (!colors) continue;
      const token = index.get(pair.foreground) as Token;
      // Contrast ignores alpha: a translucent token would pass as if it were opaque.
      const translucent = [pair.foreground, pair.background][colors.findIndex((value) => !isOpaque(value))];
      if (translucent) {
        issues.push({
          rule: 'contrast',
          file: token.file,
          path: pair.foreground,
          message: `on ${pair.background}: ${translucent} is translucent in ${scope.mode} mode, so its contrast depends on what lies under it`,
        });
        continue;
      }
      const ratio = contrast(...colors);
      if (ratio >= pair.minimum) continue;
      issues.push({
        rule: 'contrast',
        file: token.file,
        path: pair.foreground,
        message: `on ${pair.background} gives ${formatRatio(ratio)}:1 in ${scope.mode} mode, below ${pair.minimum}:1`,
      });
    }
  }
  return issues;
}

/** The `$ref` targets of a list of sources, or undefined when the list is malformed. */
function refs(sources: unknown): string[] | undefined {
  if (!Array.isArray(sources)) return undefined;
  const targets = sources.map((source) => (isObject(source) ? source['$ref'] : undefined));
  return targets.every((target) => typeof target === 'string') ? (targets as string[]).sort() : undefined;
}

const sameList = (a: string[] | undefined, b: string[]) => a !== undefined && a.join('\n') === b.join('\n');

/**
 * The resolver document matches the token files: version 2025.10, one `primitives` set listing
 * every primitive file, one `mode` modifier whose contexts list the files of each mode, light by
 * default, and the primitives resolved first.
 */
export function checkResolver(files: TokenFile[], resolver: ResolverFile | undefined): Issue[] {
  if (files.every((file) => file.mode === undefined)) return [];
  if (!resolver)
    return [{ rule: 'resolver', file: 'tokens/', message: 'has semantic tokens but no resolver document' }];
  const at = { rule: 'resolver', file: resolver.path };
  const json = resolver.json;
  const issues: Issue[] = [];
  const local = (file: TokenFile) => file.path.replace(/^tokens\//, '');
  if (json['version'] !== '2025.10') issues.push({ ...at, path: 'version', message: 'must be "2025.10"' });

  const sets = isObject(json['sets']) ? json['sets'] : {};
  const primitives = isObject(sets['primitives']) ? sets['primitives'] : {};
  const expectedPrimitives = files
    .filter((f) => f.layer === 'primitives')
    .map(local)
    .sort();
  if (Object.keys(sets).join() !== 'primitives' || !sameList(refs(primitives['sources']), expectedPrimitives)) {
    issues.push({
      ...at,
      path: 'sets',
      message: `must hold one set, primitives, with sources ${expectedPrimitives.join(', ')}`,
    });
  }

  const modifiers = isObject(json['modifiers']) ? json['modifiers'] : {};
  const mode = isObject(modifiers['mode']) ? modifiers['mode'] : {};
  const contexts = isObject(mode['contexts']) ? mode['contexts'] : {};
  if (Object.keys(modifiers).join() !== 'mode' || Object.keys(contexts).sort().join() !== [...MODES].sort().join()) {
    issues.push({
      ...at,
      path: 'modifiers',
      message: `must hold one modifier, mode, with the contexts ${MODES.join(' and ')}`,
    });
  } else {
    for (const name of MODES) {
      const expected = files
        .filter((f) => f.mode === name)
        .map(local)
        .sort();
      if (!sameList(refs(contexts[name]), expected)) {
        issues.push({
          ...at,
          path: `modifiers.mode.contexts.${name}`,
          message: `must list ${expected.join(', ') || 'the files of that mode'}`,
        });
      }
    }
    if (mode['default'] !== MODES[0]) {
      issues.push({ ...at, path: 'modifiers.mode.default', message: `must be "${MODES[0]}"` });
    }
  }

  if (
    JSON.stringify(json['resolutionOrder']) !==
    JSON.stringify([{ $ref: '#/sets/primitives' }, { $ref: '#/modifiers/mode' }])
  ) {
    issues.push({ ...at, path: 'resolutionOrder', message: 'must resolve #/sets/primitives, then #/modifiers/mode' });
  }
  return issues;
}

/** All rules, in the order they are reported. An empty token set is an issue too. */
export function validate(files: TokenFile[], resolver?: ResolverFile): Issue[] {
  if (files.length === 0) return [{ rule: 'files', file: 'tokens/', message: 'no token file found' }];
  return [
    ...[
      checkSchema,
      checkUnsupported,
      checkTypes,
      checkDuplicates,
      checkNames,
      checkLayers,
      checkColors,
      checkShadows,
      checkScales,
      checkDimensions,
      checkTypography,
      checkModes,
      checkContrast,
    ].flatMap((rule) => rule(files)),
    ...checkResolver(files, resolver),
  ];
}
