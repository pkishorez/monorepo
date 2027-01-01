import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Reader } from '../contract/index.js';
import { readerLayer } from '../real/index.js';

const failureReading = (file: string) =>
  Effect.runPromise(
    Reader.use((reader) => reader.read(file)).pipe(
      Effect.flip,
      Effect.orElseSucceed(() => null),
      Effect.provide(readerLayer({ conditions: ['@kestack/source'] })),
    ),
  );

const readBack = (file: string) =>
  Effect.runPromise(
    Reader.use((reader) => reader.read(file)).pipe(
      Effect.provide(readerLayer({ conditions: ['@kestack/source'] })),
    ),
  );

const written = (source: string) => {
  const file = join(mkdtempSync(join(tmpdir(), 'workbench-')), 'workbench.ts');
  writeFileSync(file, source);
  return file;
};

describe('Reader', () => {
  it('reads a workbench.ts back as its Definition', async () => {
    const file = join(import.meta.dirname, 'fixture', 'workbench.ts');
    expect(await readBack(file)).toEqual({
      apps: {
        'connect/cloud': {
          name: 'cloud',
          group: 'connect',
          ways: [
            {
              name: 'default',
              folder: 'cloud',
              run: { _tag: 'Command', command: 'pnpm start', serves: true },
              env: {},
            },
          ],
          instances: 'one-per-worktree',
        },
        'connect/launcher': {
          name: 'launcher',
          group: 'connect',
          ways: [
            {
              name: 'default',
              folder: 'launcher',
              build: 'pnpm build',
              run: { _tag: 'Command', command: 'pnpm start', serves: false },
              env: {
                CLOUD_URL: {
                  _tag: 'Reference',
                  app: 'connect/cloud',
                  of: 'url',
                },
              },
              data: { _tag: 'Env', env: 'KESTACK_HOME' },
            },
          ],
          instances: 'many-per-worktree',
        },
      },
    });
  });

  it('reads it again only once it, or a file it imports, has changed', async () => {
    const file = written(
      "import { apps } from './apps.ts';\nexport default { apps };",
    );
    const apps = join(dirname(file), 'apps.ts');
    writeFileSync(apps, 'export const apps = {};');
    await Effect.runPromise(
      Effect.gen(function* () {
        const { read } = yield* Reader;
        const first = yield* read(file);
        expect(yield* read(file)).toBe(first);
        writeFileSync(
          apps,
          "export const apps = { web: { name: 'web', group: null, instances: 'one-per-worktree', ways: [{ name: 'default', folder: 'web', run: { _tag: 'Command', command: 'x', serves: false }, env: {} }] } };",
        );
        expect(Object.keys((yield* read(file)).apps)).toEqual(['web']);
      }).pipe(Effect.provide(readerLayer({ conditions: [] }))),
    );
  });

  it("reads this repo's own workbench.ts", async () => {
    const file = join(
      import.meta.dirname,
      '../../../../../../../../workbench.ts',
    );
    expect(Object.keys((await readBack(file)).apps)).toEqual([
      'auth',
      'hybrid',
      'connect/cloud-server',
      'connect/cloud-ui',
      'connect/launcher',
      'connect/connect-ui',
      'connect/todos',
      'connect/library',
      'connect/ui-to-update',
      'connect/ui-to-rescue',
      'samples/auth',
      'samples/todos',
      'samples/notes',
      'samples/website',
      'samples/cli',
      'samples-partner',
    ]);
  });

  it('answers what a workbench.ts threw', async () => {
    const file = written("throw new Error('no cloud folder');\n");
    expect(await failureReading(file)).toMatchObject({
      _tag: 'WorkbenchUnreadable',
      file,
      message: expect.stringContaining('no cloud folder'),
    });
  });

  it('says where the mistake is, without what Node ran to find it', async () => {
    const file = written('export default {\n  a: 1\n  b: 2\n');
    const message = (await failureReading(file))?.message;
    expect(message).toContain('workbench.ts:3');
    expect(message).not.toContain('node:internal');
  });

  it('refuses a Definition that takes the url of an app with many instances', async () => {
    const way = {
      name: 'default',
      folder: 'many',
      run: { _tag: 'Command', command: 'pnpm start', serves: true },
      env: {},
    };
    const many = {
      name: 'many',
      group: null,
      ways: [way],
      instances: 'many-per-worktree',
    };
    const env = { URL: { _tag: 'Reference', app: 'many', of: 'url' } };
    const taker = {
      ...many,
      name: 'taker',
      ways: [{ ...way, env }],
      instances: 'one-per-worktree',
    };
    const file = written(
      `export default ${JSON.stringify({ apps: { many, taker } })};\n`,
    );
    expect(await failureReading(file)).toMatchObject({
      _tag: 'WorkbenchUnreadable',
      message: expect.stringContaining('has many instances, so it has no url'),
    });
  });
});
