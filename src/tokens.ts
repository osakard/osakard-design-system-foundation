import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** The token layers of the foundation, one folder each under `tokens/`. */
export const LAYERS = ['primitives', 'semantic'] as const;
export type Layer = (typeof LAYERS)[number];

/** The modes of the one theme. Semantic tokens live in one folder per mode: `semantic/light/`. */
export const MODES = ['light', 'dark'] as const;
export type Mode = (typeof MODES)[number];

/** The extension of every token file. */
export const TOKEN_FILE_EXTENSION = '.tokens.json';

/** The resolver document at the root of `tokens/` (DTCG Resolver Module 2025.10). */
export const RESOLVER_FILE = 'osakard.resolver.json';

/** A parsed `.tokens.json` file. */
export interface TokenFile {
  /** Path relative to the repository root, with forward slashes. */
  path: string;
  layer: Layer;
  /** The mode of a semantic file; primitives belong to every mode. */
  mode?: Mode;
  json: Record<string, unknown>;
}

/** The parsed resolver document. */
export interface ResolverFile {
  path: string;
  json: Record<string, unknown>;
}

/** One token, flattened out of its group tree. */
export interface Token {
  /** Dot path, e.g. `color.yellow.300`. */
  path: string;
  /** The file that declares it. */
  file: string;
  layer: Layer;
  mode?: Mode;
  /** Own `$type`, or the one inherited from the closest group. */
  type: string | undefined;
  value: unknown;
  description: string | undefined;
}

/** A token tree that cannot be loaded: unreadable, not JSON, or in the wrong place. */
export class TokenLoadError extends Error {
  readonly file: string;

  constructor(file: string, message: string) {
    super(message);
    this.name = 'TokenLoadError';
    this.file = file;
  }
}

const REFERENCE = /^\{([^{}]+)\}$/;

/** Whether a `$value` is a curly-brace reference such as `{color.gray.50}`. */
export function isReference(value: unknown): value is string {
  return typeof value === 'string' && REFERENCE.test(value);
}

/** The dot path a reference points to: `{color.gray.50}` gives `color.gray.50`. */
export function referencePath(reference: string): string {
  const match = REFERENCE.exec(reference);
  if (!match?.[1]) throw new Error(`Not a reference: ${reference}`);
  return match[1];
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The unit of every dimension: a CSS pixel on the web, a point on Apple platforms. */
export const DIMENSION_UNIT = 'px';

/** A dimension `$value` as defined by DTCG 2025.10: `{ "value": 16, "unit": "px" }`. */
export interface DimensionValue {
  value: number;
  unit: string;
}

/** Whether a value is a well-formed DTCG dimension: a finite number and a unit. */
export function isDimensionValue(value: unknown): value is DimensionValue {
  return (
    isObject(value) &&
    typeof value['value'] === 'number' &&
    Number.isFinite(value['value']) &&
    typeof value['unit'] === 'string'
  );
}

const toPosix = (path: string) => path.split(sep).join('/');

function readJsonObject(absolute: string, path: string): Record<string, unknown> {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(absolute, 'utf8'));
  } catch (error) {
    throw new TokenLoadError(path, `is not valid JSON: ${(error as Error).message}`);
  }
  if (!isObject(json)) throw new TokenLoadError(path, 'must hold a JSON object at its root');
  return json;
}

/**
 * Every `.tokens.json` file under `tokens/`, with its layer and, for a semantic file, its mode.
 * Anything else under `tokens/` is an error rather than something silently skipped: a misspelt
 * layer or mode folder would otherwise hide its tokens from every check.
 */
export function loadTokenFiles(root: string): TokenFile[] {
  const tokensDir = join(root, 'tokens');
  if (!existsSync(tokensDir)) return [];
  for (const entry of readdirSync(tokensDir)) {
    if (entry.startsWith('.') || entry === RESOLVER_FILE) continue;
    if (!(LAYERS as readonly string[]).includes(entry) || !statSync(join(tokensDir, entry)).isDirectory()) {
      throw new TokenLoadError(
        toPosix(relative(root, join(tokensDir, entry))),
        `is neither a layer folder (${LAYERS.join(', ')}) nor ${RESOLVER_FILE}`,
      );
    }
  }

  const files: TokenFile[] = [];
  for (const layer of LAYERS) {
    const dir = join(tokensDir, layer);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir, { recursive: true, encoding: 'utf8' }).sort()) {
      const absolute = join(dir, entry);
      const path = toPosix(relative(root, absolute));
      if (statSync(absolute).isDirectory() || entry.split(sep).pop()?.startsWith('.')) continue;
      if (!entry.endsWith(TOKEN_FILE_EXTENSION)) {
        throw new TokenLoadError(path, `is not a token file (expected the ${TOKEN_FILE_EXTENSION} extension)`);
      }
      if (layer === 'primitives') {
        files.push({ path, layer, json: readJsonObject(absolute, path) });
        continue;
      }
      const folder = entry.split(sep)[0] ?? '';
      if (!entry.includes(sep) || !(MODES as readonly string[]).includes(folder)) {
        throw new TokenLoadError(path, `is not in a mode folder (expected semantic/${MODES.join('/ or semantic/')}/)`);
      }
      files.push({ path, layer, mode: folder as Mode, json: readJsonObject(absolute, path) });
    }
  }
  return files;
}

/** The resolver document, when `tokens/` has one. */
export function loadResolver(root: string): ResolverFile | undefined {
  const absolute = join(root, 'tokens', RESOLVER_FILE);
  if (!existsSync(absolute)) return undefined;
  const path = toPosix(relative(root, absolute));
  return { path, json: readJsonObject(absolute, path) };
}

/**
 * The files that make up one mode: every primitive file, plus the semantic files of that mode.
 * Primitives alone are one scope with no mode, before any semantic token exists.
 */
export function scopes(files: TokenFile[]): { mode: Mode | undefined; files: TokenFile[] }[] {
  const primitives = files.filter((file) => file.layer === 'primitives');
  if (files.every((file) => file.mode === undefined)) return [{ mode: undefined, files: primitives }];
  return MODES.map((mode) => ({ mode, files: [...primitives, ...files.filter((file) => file.mode === mode)] }));
}

/**
 * Flattens a token tree. A node with `$value` is a token; any other object is a group.
 * `$root` gives a group its own value (DTCG 2025.10), under the path `group.$root`.
 */
export function flatten(file: TokenFile): Token[] {
  const tokens: Token[] = [];
  const walk = (node: Record<string, unknown>, path: string[], inheritedType: string | undefined) => {
    const type = typeof node['$type'] === 'string' ? node['$type'] : inheritedType;
    if ('$value' in node) {
      tokens.push({
        path: path.join('.'),
        file: file.path,
        layer: file.layer,
        ...(file.mode && { mode: file.mode }),
        type,
        value: node['$value'],
        description: typeof node['$description'] === 'string' ? node['$description'] : undefined,
      });
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith('$') && key !== '$root') continue;
      if (isObject(child)) walk(child, [...path, key], type);
    }
  };
  walk(file.json, [], undefined);
  return tokens;
}

/**
 * All tokens of all files, keyed by dot path. When two files declare the same path, the first one
 * wins here; the `duplicate` rule reports the clash.
 */
export function indexTokens(files: TokenFile[]): Map<string, Token> {
  const index = new Map<string, Token>();
  for (const file of files) {
    for (const token of flatten(file)) if (!index.has(token.path)) index.set(token.path, token);
  }
  return index;
}

/**
 * Follows a chain of references and returns every token on it, the final one last.
 * Throws on a missing target or a cycle.
 */
export function resolveChain(index: Map<string, Token>, token: Token): Token[] {
  const chain = [token];
  const seen = new Set<string>([token.path]);
  let current = token;
  while (isReference(current.value)) {
    const target = referencePath(current.value);
    if (seen.has(target)) throw new Error(`reference cycle: ${[...seen, target].join(' → ')}`);
    const next = index.get(target);
    if (!next) throw new Error(`points to ${target}, which does not exist`);
    seen.add(target);
    chain.push(next);
    current = next;
  }
  return chain;
}

/** The token holding the final value of a chain of references. */
export function resolve(index: Map<string, Token>, token: Token): Token {
  const chain = resolveChain(index, token);
  return chain[chain.length - 1] as Token;
}
