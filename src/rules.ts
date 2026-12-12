import { readFileSync } from 'node:fs';
import { Ajv, type ErrorObject, type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import { AUTHORING_SPACE, inSrgbGamut, isColorValue, lightness, toHex } from './color.ts';
import { flatten, indexTokens, isObject, isReference, resolveChain, type TokenFile } from './tokens.ts';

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

/** A token path is declared once, across every file. */
export function checkDuplicates(files: TokenFile[]): Issue[] {
  const first = new Map<string, string>();
  const issues: Issue[] = [];
  for (const file of files) {
    for (const token of flatten(file)) {
      const earlier = first.get(token.path);
      if (earlier === undefined) first.set(token.path, token.file);
      else {
        issues.push({
          rule: 'duplicate',
          file: token.file,
          path: token.path,
          message: `is already declared in ${earlier}`,
        });
      }
    }
  }
  return issues;
}

/** Group and token names are kebab-case, or a scale step. */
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
      }
      if (isObject(child)) walk(child, childPath, file);
    }
  };
  for (const file of files) walk(file.json, [], file.path);
  return issues;
}

/**
 * Layering: primitives hold raw values only; semantic tokens hold references only, and each one
 * ends on a primitive of the same type. References resolve, without cycles.
 */
export function checkLayers(files: TokenFile[]): Issue[] {
  const index = indexTokens(files);
  const issues: Issue[] = [];
  for (const file of files) {
    for (const token of flatten(file)) {
      const at = { file: token.file, path: token.path };
      if (token.layer === 'primitives' && isReference(token.value)) {
        issues.push({ rule: 'layers', ...at, message: 'is a primitive, so it holds a raw value, not a reference' });
        continue;
      }
      if (token.layer === 'semantic' && !isReference(token.value)) {
        issues.push({
          rule: 'layers',
          ...at,
          message: 'is a semantic token, so it points to a primitive, never to a raw value',
        });
        continue;
      }
      if (!isReference(token.value)) continue;
      let chain;
      try {
        chain = resolveChain(index, token);
      } catch (error) {
        issues.push({ rule: 'layers', ...at, message: (error as Error).message });
        continue;
      }
      const target = chain[chain.length - 1];
      if (!target) continue;
      if (target.layer !== 'primitives') {
        issues.push({ rule: 'layers', ...at, message: `resolves to ${target.path}, which is not a primitive` });
      }
      const mismatch = chain.find((link) => link.type && token.type && link.type !== token.type);
      if (mismatch) {
        issues.push({
          rule: 'layers',
          ...at,
          message: `is a ${token.type} token but resolves through ${mismatch.path}, a ${mismatch.type} token`,
        });
      }
    }
  }
  return issues;
}

/**
 * Every literal colour is a well-formed DTCG colour object, written in OKLCH, in the sRGB gamut,
 * with an exact 6-digit `hex` fallback. The official schema cannot check a value whose `$type` is
 * inherited from a group, hence the shape check here.
 */
export function checkColors(files: TokenFile[]): Issue[] {
  const issues: Issue[] = [];
  for (const file of files) {
    for (const token of flatten(file)) {
      if (token.type !== 'color' || isReference(token.value)) continue;
      const at = { file: token.file, path: token.path };
      if (!isColorValue(token.value)) {
        issues.push({
          rule: 'color',
          ...at,
          message: 'is not a DTCG colour object (colorSpace, three components, optional alpha and hex)',
        });
        continue;
      }
      if (token.value.colorSpace !== AUTHORING_SPACE) {
        issues.push({
          rule: 'color',
          ...at,
          message: `is written in ${token.value.colorSpace}; colours are written in ${AUTHORING_SPACE}`,
        });
        continue;
      }
      if (!inSrgbGamut(token.value)) {
        issues.push({ rule: 'color', ...at, message: 'is outside the sRGB gamut' });
        continue;
      }
      const expected = toHex(token.value);
      if (token.value.hex === undefined) {
        issues.push({ rule: 'color', ...at, message: `has no hex fallback (expected ${expected})` });
      } else if (token.value.hex !== expected) {
        issues.push({ rule: 'color', ...at, message: `hex fallback ${token.value.hex} does not match ${expected}` });
      }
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

/** All rules, in the order they are reported. An empty token set is an issue too. */
export function validate(files: TokenFile[]): Issue[] {
  if (files.length === 0) return [{ rule: 'files', file: 'tokens/', message: 'no token file found' }];
  return [
    checkSchema,
    checkUnsupported,
    checkTypes,
    checkDuplicates,
    checkNames,
    checkLayers,
    checkColors,
    checkScales,
  ].flatMap((rule) => rule(files));
}
