import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';
import { loadPackage, verify } from '../index.js';
import { buildPackage, sha256 } from './fixtures/package.js';

const HASH = 'b'.repeat(64);

const readFrom = (files: Record<string, Uint8Array>) => (file: string) =>
  Effect.succeed(Object.hasOwn(files, file) ? files[file]! : null);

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

  it('refuses a plugin.json an older kit built, which names no contracts, and says to rebuild it', async () => {
    const old = new TextEncoder().encode(
      JSON.stringify({
        name: 'notes',
        about: 'Notes.',
        mcp: false,
        minCli: '0.0.6',
        files: {},
      }),
    );
    await expect(
      Effect.runPromise(loadPackage(readFrom({ 'plugin.json': old }))),
    ).rejects.toThrow(
      'its plugin.json names no contracts, so an older kit built it: rebuild the Plugin with the current kit',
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
