import { spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, expect, it } from 'vitest';

const SDK = join(import.meta.dirname, '../../..');

const { dependencies, devDependencies } = JSON.parse(
  readFileSync(join(SDK, 'package.json'), 'utf8'),
);

const USES: Record<string, string> = { ...dependencies, ...devDependencies };

const folder = mkdtempSync(join(tmpdir(), 'starter-'));

const link = (target: string, name: string) => {
  const at = join(folder, 'node_modules', name);
  mkdirSync(dirname(at), { recursive: true });
  symlinkSync(target, at);
};

afterAll(() => rmSync(folder, { recursive: true, force: true }));

it('builds what a new App begins as', () => {
  cpSync(join(SDK, 'starter'), folder, { recursive: true });
  link(SDK, '@kestack/connect-sdk');
  for (const name of Object.keys(USES))
    link(join(SDK, 'node_modules', name), name);
  const { status, stderr } = spawnSync(
    process.execPath,
    [join(SDK, 'bin/connect-app.mjs'), 'build'],
    { cwd: folder, encoding: 'utf8' },
  );
  expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
  expect(readdirSync(join(folder, 'dist')).sort()).toEqual([
    'app.json',
    'server.mjs',
    'ui.mjs',
  ]);
}, 60_000);
