import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';
import { listCatalog, memoryBucket } from '../../services/catalog/index.ts';
import { publishApps } from '../index.ts';
import type { BuiltApp } from '../index.ts';

const CONNECT = {
  version: '2.0.0',
  provides: { 'connect-server/for-app-server': '1.0' },
};

const built = (version: string, needs = CONNECT.provides): BuiltApp => {
  const manifest = {
    id: 'todos',
    name: 'Todos',
    icon: 'check',
    description: 'What to do',
    version,
    needs,
    sha256: {},
  };
  return {
    manifest,
    files: {
      'app.json': JSON.stringify(manifest),
      'server.mjs': `export const server = '${version}';`,
      'ui.mjs': `export const ui = '${version}';`,
    },
  };
};

describe('publishApps', () => {
  it('puts every file of a new version on the shelf, and the catalog lists it', async () => {
    const shelf = memoryBucket({});
    await Effect.runPromise(publishApps(shelf, [built('1.0.0')], CONNECT));
    const catalog = await Effect.runPromise(listCatalog(shelf));
    expect(catalog[0]?.versions.map(({ version }) => version)).toEqual([
      '1.0.0',
    ]);
    expect(await (await shelf.get('apps/todos/1.0.0/ui.mjs'))?.text()).toBe(
      `export const ui = '1.0.0';`,
    );
  });

  it('puts nothing when any App is refused', async () => {
    const shelf = memoryBucket({});
    const exit = await Effect.runPromiseExit(
      publishApps(
        shelf,
        [built('1.0.0', { 'connect-server/for-app-server': '9.0' })],
        CONNECT,
      ),
    );
    expect(Exit.isFailure(exit)).toBe(true);
    expect(await Effect.runPromise(listCatalog(shelf))).toEqual([]);
  });
});
