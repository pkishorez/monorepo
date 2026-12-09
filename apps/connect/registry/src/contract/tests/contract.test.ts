import { Effect, Exit, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { PluginPackageJson } from '@kestack/connect-plugin';
import {
  contentTypeOf,
  fileOfPath,
  filePath,
  fileResponse,
  fileUrl,
  IMMUTABLE,
  isRpcPath,
  Listing,
  listingOf,
  loadPackage,
  rpcUrl,
  verify,
} from '../index.js';
import { buildPackage, sha256 } from './fixtures/package.js';

const HASH = 'b'.repeat(64);

const readFrom = (files: Record<string, Uint8Array>) => (file: string) =>
  Effect.succeed(Object.hasOwn(files, file) ? files[file]! : null);

describe('Registry paths', () => {
  it('names a file of a Package by its hash, and reads it back', () => {
    expect(filePath(HASH, 'ui.mjs')).toBe(`/registry/packages/${HASH}/ui.mjs`);
    expect(fileUrl('https://a.example/', HASH, 'plugin.json')).toBe(
      `https://a.example/registry/packages/${HASH}/plugin.json`,
    );
    expect(rpcUrl('https://a.example//')).toBe(
      'https://a.example/registry/rpc',
    );
    expect(isRpcPath('/registry/rpc')).toBe(true);
    expect(isRpcPath('/registry/rpc/')).toBe(true);
    expect(fileOfPath(filePath(HASH, 'server.mjs'))).toEqual({
      hash: HASH,
      file: 'server.mjs',
    });
  });

  it('reads no file from a path that is not one', () => {
    for (const wrong of [
      `/registry/packages/${HASH}/other.js`,
      `/registry/packages/${HASH.toUpperCase()}/ui.mjs`,
      `/registry/packages/${HASH}/ui.mjs/more`,
      `/registry/packages/../ui.mjs`,
      '/registry/rpc',
    ])
      expect(fileOfPath(wrong)).toBeNull();
  });

  it('types each file it serves', () => {
    expect(contentTypeOf('server.mjs')).toMatch(/^text\/javascript/);
    expect(contentTypeOf('ui.css')).toMatch(/^text\/css/);
    expect(contentTypeOf('ui.html')).toMatch(/^text\/html/);
    expect(contentTypeOf('plugin.json')).toMatch(/^application\/json/);
  });

  it('answers a file for good, a page sandboxed, and nothing with a 404', async () => {
    const page = fileResponse({
      body: new TextEncoder().encode('<p>hi</p>'),
      size: 9,
      contentType: contentTypeOf('ui.html'),
      cacheControl: IMMUTABLE,
    });
    expect(page.headers.get('cache-control')).toBe(IMMUTABLE);
    expect(page.headers.get('content-security-policy')).toBe('sandbox');
    expect(page.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await page.text()).toBe('<p>hi</p>');
    expect(fileResponse(null).status).toBe(404);
  });
});

describe('a Listing', () => {
  it('says whether the Package ships a Plugin UI or a page, its title, what it uses and its files', () => {
    const built = buildPackage('notes', { ui: true });
    const pkg = Schema.decodeUnknownSync(PluginPackageJson)(
      new TextDecoder().decode(built.files['plugin.json']),
    );
    expect(listingOf(pkg, built.hash)).toEqual({
      name: 'notes',
      title: 'notes',
      about: 'The notes Plugin.',
      uses: [],
      mcp: false,
      hash: built.hash,
      minConnect: '0.1.0',
      ui: { component: true, html: false },
      files: pkg.files,
    });
    expect(
      listingOf({ ...pkg, title: 'Notes', uses: ['todos'] }, built.hash),
    ).toMatchObject({ title: 'Notes', uses: ['todos'] });
  });

  it('reads a Listing written before it had a title, uses or files', () => {
    expect(
      Schema.decodeUnknownSync(Listing)({
        name: 'notes',
        about: 'Notes.',
        mcp: false,
        hash: 'a'.repeat(64),
        minConnect: '0.1.0',
        ui: { component: false, html: false },
      }),
    ).not.toHaveProperty('uses');
  });
});

describe('loading a Package', () => {
  it('checks every file against its plugin.json, and plugin.json against its hash', async () => {
    const built = buildPackage('notes', { ui: true, html: true });
    const loaded = await Effect.runPromise(
      loadPackage(readFrom(built.files), built.hash),
    );
    expect(loaded.hash).toBe(built.hash);
    expect([...loaded.files.keys()].sort()).toEqual(
      ['plugin.json', 'server.mjs', 'ui.css', 'ui.html', 'ui.mjs'].sort(),
    );
  });

  it('refuses a changed file, a missing one, or another Package', async () => {
    const built = buildPackage('notes', { ui: true });
    const why = async (
      files: Record<string, Uint8Array>,
      expected?: string,
    ) => {
      const exit = await Effect.runPromiseExit(
        loadPackage(readFrom(files), expected),
      );
      return Exit.isFailure(exit) ? JSON.stringify(exit.cause) : 'loaded';
    };
    expect(
      await why({ ...built.files, 'ui.mjs': new Uint8Array([1]) }),
    ).toMatch(/ui\.mjs has sha256/);
    const { 'ui.css': _css, ...missing } = built.files;
    expect(await why(missing)).toMatch(/lists ui\.css/);
    expect(await why(built.files, HASH)).toMatch(/not b{64}/);
    expect(await why({ 'plugin.json': new Uint8Array([1]) })).toMatch(
      /not a Package/,
    );
  });

  it('verifies any bytes against a sha256', async () => {
    const bytes = new TextEncoder().encode('hello');
    await expect(Effect.runPromise(verify(bytes, sha256(bytes)))).resolves.toBe(
      bytes,
    );
    await expect(Effect.runPromise(verify(bytes, HASH))).rejects.toThrow(
      /sha256/,
    );
  });
});
