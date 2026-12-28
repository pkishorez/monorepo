import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { howToBuild } from '../app-package.ts';
import type { AppInFolder } from '../app-package.ts';

const bin = mkdtempSync(join(tmpdir(), 'bin-'));
writeFileSync(join(bin, 'yarn'), '');

const app: AppInFolder = {
  id: 'habits',
  name: 'Habits',
  icon: 'sprout',
  description: 'Days',
  output: 'dist',
  command: null,
  hasScript: true,
  manager: 'yarn',
  sdk: '/habits/node_modules/@kestack/connect-sdk',
};

it('uses the App’s own command before anything else', () => {
  expect(howToBuild({ ...app, command: 'make app' }, bin)).toEqual({
    said: 'make app',
    program: '/bin/sh',
    args: ['-c', 'make app'],
  });
});

it('runs the build script with the package manager the App uses', () => {
  expect(howToBuild(app, bin).said).toBe('yarn run build');
});

it('builds with the SDK itself when that package manager is not on this Computer, or there is no script', () => {
  const withSdk = {
    said: 'the Connect SDK',
    program: process.execPath,
    args: [
      '/habits/node_modules/@kestack/connect-sdk/bin/connect-app.mjs',
      'build',
    ],
  };
  expect(howToBuild({ ...app, manager: 'bun' }, bin)).toEqual(withSdk);
  expect(howToBuild({ ...app, hasScript: false }, bin)).toEqual(withSdk);
});
