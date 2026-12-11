import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, expect, it } from 'vitest';
import { Plugin } from '../server/index.ts';
import { failedChecks } from '../server/checks.ts';
import { isInstalled } from '../server/node/programs.ts';
import { NotesPlugin, notesServer } from './fixture.ts';

const folder = mkdtempSync(join(tmpdir(), 'connect-checks-'));

afterAll(() => rmSync(folder, { recursive: true, force: true }));

it('gives every message, in order, and turns a check that breaks into one', async () => {
  const failed = await Effect.runPromise(
    failedChecks([
      Effect.succeed(true),
      Effect.succeed('Install git.'),
      Effect.fail(new Error('no disk')),
      Effect.die('odd'),
      Plugin.hasProgram('no-such-program-here', 'Install it.'),
      Plugin.hasProgram('node', 'Install node.'),
    ]),
  );
  expect(failed).toEqual([
    'Install git.',
    'A setup check failed: no disk',
    'A setup check failed: odd',
    'Install it.',
  ]);
});

it('finds a program on the PATH only when it can run', () => {
  const file = join(folder, 'tool');
  writeFileSync(file, '');
  chmodSync(file, 0o644);
  expect(isInstalled('tool', { PATH: folder }, 'linux')).toBe(false);
  chmodSync(file, 0o755);
  expect(isInstalled('tool', { PATH: `/nowhere:${folder}` }, 'linux')).toBe(
    true,
  );
  expect(isInstalled('tool', {}, 'linux')).toBe(false);
});

it('finds a Windows program by its ending', () => {
  const file = join(folder, 'other.CMD');
  writeFileSync(file, '');
  chmodSync(file, 0o755);
  expect(isInstalled('other', { PATH: folder }, 'win32')).toBe(true);
  expect(isInstalled('other', { PATH: folder }, 'linux')).toBe(false);
});

it('lets a test run a Plugin’s checks, and runs none by itself', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { checks, client } = yield* Plugin.test(
          NotesPlugin,
          { ...notesServer, checks: [Effect.succeed('Install git.')] },
          { computer: 'mac' },
        );
        expect(yield* client.count()).toBe(0);
        expect(yield* checks).toEqual(['Install git.']);
      }),
    ),
  ));
