import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';
import { fileResponse, IMMUTABLE } from '@kestack/connect-protocol/package';
import { cloudPackages, memoryBucket, packageKey } from '../index.js';
import { buildPackage } from './fixtures/package.js';

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

const failureOf = async <A, E>(effect: Effect.Effect<A, E>) => {
  const exit = await Effect.runPromiseExit(effect);
  return Exit.isFailure(exit) ? JSON.stringify(exit.cause) : 'succeeded';
};

describe("Cloud's Packages", () => {
  it('publishes a Package once, plugin.json last', async () => {
    const bucket = memoryBucket();
    const packages = cloudPackages(bucket);
    const notes = buildPackage('notes', { ui: true });
    const first = await run(packages.publish(notes.files));
    expect(first.hash).toBe(notes.hash);
    expect(first.uploaded.at(-1)).toBe('plugin.json');
    expect([...first.uploaded].sort()).toEqual(
      ['plugin.json', 'server.mjs', 'ui.css', 'ui.mjs'].sort(),
    );
    const stored = bucket.entries.get(packageKey(notes.hash, 'server.mjs'))!;
    expect(stored.cacheControl).toBe(IMMUTABLE);
    expect(stored.contentType).toMatch(/^text\/javascript/);
    expect((await run(packages.publish(notes.files))).uploaded).toEqual([]);
  });

  it('refuses to publish a Package whose files are not the ones it names', async () => {
    const packages = cloudPackages(memoryBucket());
    const notes = buildPackage('notes');
    expect(
      await failureOf(
        packages.publish({ ...notes.files, 'server.mjs': new Uint8Array([1]) }),
      ),
    ).toMatch(/server\.mjs has sha256/);
  });

  it('serves a file of a Package by hash, typed and for good', async () => {
    const packages = cloudPackages(memoryBucket());
    const notes = buildPackage('notes', { ui: true });
    await run(packages.publish(notes.files));
    const ui = await run(packages.file(notes.hash, 'ui.mjs'));
    expect(ui?.contentType).toMatch(/^text\/javascript/);
    expect(ui?.cacheControl).toBe(IMMUTABLE);
    expect(await fileResponse(ui).text()).toBe(`export const ui = 'notes';`);
    expect(await run(packages.file(notes.hash, 'icon.svg'))).toBeNull();
    expect(await run(packages.file('nope', 'ui.mjs'))).toBeNull();
    expect(await run(packages.file(notes.hash, '../index.json'))).toBeNull();
  });

  it('prunes every Package not kept, page by page', async () => {
    const bucket = memoryBucket({ page: 2 });
    const packages = cloudPackages(bucket);
    const kept = await run(packages.publish(buildPackage('notes').files));
    const old = await run(
      packages.publish(buildPackage('notes', { about: 'Older.' }).files),
    );
    const other = await run(
      packages.publish(buildPackage('todos', { ui: true }).files),
    );
    const removed = await run(packages.prune([kept.hash]));
    expect(removed).toEqual([old.hash, other.hash].sort());
    expect([...bucket.entries.keys()].sort()).toEqual(
      [
        packageKey(kept.hash, 'plugin.json'),
        packageKey(kept.hash, 'server.mjs'),
      ].sort(),
    );
  });
});
