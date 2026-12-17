import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'node:test';
import { validate } from '../src/rules.ts';
import {
  flatten,
  indexTokens,
  isReference,
  loadResolver,
  loadTokenFiles,
  resolve,
  resolveChain,
  TokenLoadError,
} from '../src/tokens.ts';
import { file, oklch } from './helpers.ts';

/** A temporary repository root holding the given files. */
function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'foundation-'));
  for (const [path, content] of Object.entries(files)) {
    const absolute = join(root, path);
    mkdirSync(join(absolute, '..'), { recursive: true });
    writeFileSync(absolute, content);
  }
  return root;
}

const black = JSON.stringify({ color: { $type: 'color', black: oklch(0, 0, 'none', '#000000') } });

describe('repository tokens', () => {
  test('pass every rule', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const files = loadTokenFiles(root);
    assert.ok(files.length > 0, 'no token file found');
    assert.deepEqual(validate(files, loadResolver(root)), []);
  });
});

describe('loadTokenFiles', () => {
  test('reads token files of every layer, in nested folders too', () => {
    const files = loadTokenFiles(
      repo({
        'tokens/primitives/color.tokens.json': black,
        'tokens/semantic/light/content.tokens.json': JSON.stringify({ content: { $type: 'color' } }),
      }),
    );
    assert.deepEqual(
      files.map((f) => [f.path, f.layer, f.mode]),
      [
        ['tokens/primitives/color.tokens.json', 'primitives', undefined],
        ['tokens/semantic/light/content.tokens.json', 'semantic', 'light'],
      ],
    );
  });

  test('refuses a semantic file outside a mode folder', () => {
    for (const path of ['tokens/semantic/content.tokens.json', 'tokens/semantic/dim/content.tokens.json']) {
      const root = repo({ [path]: JSON.stringify({}) });
      assert.throws(() => loadTokenFiles(root), { name: 'TokenLoadError', message: /not in a mode folder/ });
    }
  });

  test('reads the resolver document next to the layer folders', () => {
    const root = repo({
      'tokens/primitives/color.tokens.json': black,
      'tokens/osakard.resolver.json': '{"version":"2025.10"}',
    });
    assert.equal(loadTokenFiles(root).length, 1);
    assert.deepEqual(loadResolver(root), { path: 'tokens/osakard.resolver.json', json: { version: '2025.10' } });
    assert.equal(loadResolver(repo({ 'tokens/primitives/color.tokens.json': black })), undefined);
  });

  test('returns nothing when there is no tokens folder, and validate reports it', () => {
    const files = loadTokenFiles(repo({ 'README.md': '' }));
    assert.deepEqual(files, []);
    assert.deepEqual(validate(files), [{ rule: 'files', file: 'tokens/', message: 'no token file found' }]);
  });

  test('refuses a folder that is not a layer', () => {
    const root = repo({ 'tokens/primitive/color.tokens.json': black });
    assert.throws(() => loadTokenFiles(root), { name: 'TokenLoadError', message: /neither a layer folder/ });
  });

  test('refuses a file without the token extension', () => {
    const root = repo({ 'tokens/primitives/color.json': black });
    assert.throws(
      () => loadTokenFiles(root),
      (error: unknown) => {
        assert.ok(error instanceof TokenLoadError);
        assert.equal(error.file, 'tokens/primitives/color.json');
        return true;
      },
    );
  });

  test('names the file holding invalid JSON', () => {
    const root = repo({ 'tokens/primitives/color.tokens.json': '{ "color": ' });
    assert.throws(
      () => loadTokenFiles(root),
      (error: unknown) => {
        assert.ok(error instanceof TokenLoadError);
        assert.equal(error.file, 'tokens/primitives/color.tokens.json');
        assert.match(error.message, /not valid JSON/);
        return true;
      },
    );
  });

  test('refuses a JSON array at the root', () => {
    const root = repo({ 'tokens/primitives/color.tokens.json': '[]' });
    assert.throws(() => loadTokenFiles(root), { message: /JSON object/ });
  });
});

describe('flatten', () => {
  test('inherits $type from the closest group and keeps descriptions', () => {
    const tokens = flatten(
      file('primitives', {
        color: { $type: 'color', black: { ...oklch(0, 0, 'none', '#000000'), $description: 'Black.' } },
      }),
    );
    assert.equal(tokens.length, 1);
    assert.equal(tokens[0]?.path, 'color.black');
    assert.equal(tokens[0]?.type, 'color');
    assert.equal(tokens[0]?.description, 'Black.');
  });

  test('lets a token override the inherited $type', () => {
    const tokens = flatten(
      file('primitives', { size: { $type: 'dimension', ratio: { $type: 'number', $value: 1.5 } } }),
    );
    assert.equal(tokens[0]?.type, 'number');
  });

  test('reads a group $root token', () => {
    const tokens = flatten(file('primitives', { color: { $type: 'color', $root: oklch(0, 0, 'none', '#000000') } }));
    assert.equal(tokens[0]?.path, 'color.$root');
  });
});

describe('references', () => {
  test('recognise the curly-brace syntax only', () => {
    assert.ok(isReference('{color.gray.50}'));
    assert.ok(!isReference('color.gray.50'));
    assert.ok(!isReference({ $ref: '#/color/gray/50' }));
  });

  test('resolve a chain across files to the final token', () => {
    const index = indexTokens([
      file('primitives', { color: { $type: 'color', black: oklch(0, 0, 'none', '#000000') } }),
      file(
        'semantic',
        { content: { $type: 'color', primary: { $value: '{color.black}' }, body: { $value: '{content.primary}' } } },
        'tokens/semantic/content.tokens.json',
      ),
    ]);
    const body = index.get('content.body');
    assert.ok(body);
    assert.deepEqual(
      resolveChain(index, body).map((token) => token.path),
      ['content.body', 'content.primary', 'color.black'],
    );
    assert.equal(resolve(index, body).path, 'color.black');
  });

  test('report a cycle', () => {
    const index = indexTokens([
      file('semantic', { a: { $type: 'color', one: { $value: '{a.two}' }, two: { $value: '{a.one}' } } }),
    ]);
    const one = index.get('a.one');
    assert.ok(one);
    assert.throws(() => resolve(index, one), /cycle/);
  });

  test('keep the first declaration when two files clash', () => {
    const index = indexTokens([
      file(
        'primitives',
        { color: { $type: 'color', black: oklch(0, 0, 'none', '#000000') } },
        'tokens/primitives/a.tokens.json',
      ),
      file(
        'primitives',
        { color: { $type: 'color', black: oklch(1, 0, 'none', '#ffffff') } },
        'tokens/primitives/b.tokens.json',
      ),
    ]);
    assert.equal(index.get('color.black')?.file, 'tokens/primitives/a.tokens.json');
  });
});
