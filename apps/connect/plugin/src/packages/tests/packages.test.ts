import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  contentTypeOf,
  fileOfPath,
  filePath,
  fileResponse,
  fileUrl,
  IMMUTABLE,
  loadPackage,
  verify,
} from '../packages.js';
import { buildPackage, sha256 } from './fixtures/package.js';

const HASH = 'b'.repeat(64);

const readFrom = (files: Record<string, Uint8Array>) => (file: string) =>
  Effect.succeed(Object.hasOwn(files, file) ? files[file]! : null);

describe('Package paths', () => {
  it('names a file of a Package by its hash, and reads it back', () => {
    expect(filePath(HASH, 'ui.mjs')).toBe(`/registry/packages/${HASH}/ui.mjs`);
    expect(fileUrl('https://a.example/', HASH, 'plugin.json')).toBe(
      `https://a.example/registry/packages/${HASH}/plugin.json`,
    );
    expect(fileOfPath(filePath(HASH, 'server.mjs'))).toEqual({
      hash: HASH,
      file: 'server.mjs',
    });
  });

  it('reads no file from a path that is not one', () => {
    for (const wrong of [
      `/registry/packages/${HASH}/other.js`,
      `/registry/packages/${HASH}/ui.html`,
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
    expect(contentTypeOf('plugin.json')).toMatch(/^application\/json/);
    expect(contentTypeOf('icon.svg')).toBe('image/svg+xml');
  });

  it('answers a file for good, an icon sandboxed, and nothing with a 404', async () => {
    const icon = fileResponse({
      body: new TextEncoder().encode('<svg/>'),
      size: 6,
      contentType: contentTypeOf('icon.svg'),
      cacheControl: IMMUTABLE,
    });
    expect(icon.headers.get('cache-control')).toBe(IMMUTABLE);
    expect(icon.headers.get('content-security-policy')).toBe('sandbox');
    expect(icon.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await icon.text()).toBe('<svg/>');
    expect(fileResponse(null).status).toBe(404);
  });
});

describe('loading a Package', () => {
  it('checks every file against its plugin.json, and plugin.json against its hash', async () => {
    const built = buildPackage('notes', { ui: true });
    const loaded = await Effect.runPromise(
      loadPackage(readFrom(built.files), built.hash),
    );
    expect(loaded.hash).toBe(built.hash);
    expect([...loaded.files.keys()].sort()).toEqual(
      ['plugin.json', 'server.mjs', 'ui.css', 'ui.mjs'].sort(),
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
