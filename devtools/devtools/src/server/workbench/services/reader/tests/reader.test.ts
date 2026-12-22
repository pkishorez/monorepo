import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
        cloud: {
          run: {
            _tag: 'Command',
            folder: 'cloud',
            command: 'pnpm dev',
            serves: true,
          },
          env: {},
          instances: { _tag: 'One' },
        },
        launcher: {
          run: {
            _tag: 'Command',
            folder: 'launcher',
            build: 'pnpm build',
            command: 'tsx src/main.ts --env local --foreground',
            serves: true,
          },
          env: { CLOUD_URL: { _tag: 'Reference', app: 'cloud', of: 'url' } },
          instances: { _tag: 'Many', state: 'KESTACK_HOME' },
        },
      },
    });
  });

  it('answers what a workbench.ts threw', async () => {
    const file = written("throw new Error('no cloud folder');\n");
    expect(await failureReading(file)).toMatchObject({
      _tag: 'WorkbenchUnreadable',
      file,
      message: expect.stringContaining('no cloud folder'),
    });
  });

  it('refuses a Definition that takes the url of an app with many instances', async () => {
    const many = {
      run: {
        _tag: 'Command',
        folder: 'many',
        command: 'pnpm dev',
        serves: true,
      },
      env: {},
      instances: { _tag: 'Many' },
    };
    const taker = {
      ...many,
      env: { URL: { _tag: 'Reference', app: 'many', of: 'url' } },
      instances: { _tag: 'One' },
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
