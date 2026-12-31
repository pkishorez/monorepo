import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { readPackage } from '../../../shared/index.ts';
import { createApp } from '../create-app.ts';
import { findSdk } from '../find-sdk.ts';

const folder = realpathSync(mkdtempSync(join(tmpdir(), 'create-app-')));

const write = (file: string, text: string) => {
  const path = join(folder, file);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, text);
};

write(
  'sdk/package.json',
  '{"dependencies":{"react":"1","gone":"1"},"devDependencies":{"typescript":"1"}}',
);
write('sdk/bin/connect-app.mjs', '');
write('sdk/node_modules/react/index.js', 'react');
write('sdk/node_modules/typescript/index.js', 'typescript');
write(
  'sdk/starter/package.json',
  '{"type":"module","connect":{"id":"starter"}}',
);
write('sdk/starter/src/app-ui.tsx', 'works');
mkdirSync(join(folder, 'bin'));
mkdirSync(join(folder, 'sources'));
symlinkSync(
  join(folder, 'sdk/bin/connect-app.mjs'),
  join(folder, 'bin/connect-app'),
);

const sources = join(folder, 'sources');

const HABITS = {
  id: 'habits',
  name: 'Habits',
  icon: 'sprout',
  description: 'Days',
};

const sdk = () => {
  const found = findSdk(`/nowhere:${join(folder, 'bin')}`);
  if (found === null) throw new Error('No SDK was found');
  return found;
};

it('has no SDK without its command', () => {
  expect(findSdk('/nowhere')).toBeNull();
});

it('makes an App that is ready to be built, with what the SDK uses', async () => {
  const made = await Effect.runPromise(createApp(sources, HABITS, sdk()));
  expect(readPackage(made)).toMatchObject({ _tag: 'App', app: HABITS });
  expect(readFileSync(join(made, 'src/app-ui.tsx'), 'utf8')).toBe('works');
  for (const name of ['react', 'typescript'])
    expect(existsSync(join(made, 'node_modules', name, 'index.js'))).toBe(true);
  expect(readdirSync(sources)).toEqual(['habits']);
});

it('leaves an App that is there as it is, and refuses a folder that is not it', async () => {
  write('sources/habits/src/app-ui.tsx', 'changed');
  const made = await Effect.runPromise(createApp(sources, HABITS, sdk()));
  expect(readFileSync(join(made, 'src/app-ui.tsx'), 'utf8')).toBe('changed');
  write('sources/recipes/notes.txt', 'mine');
  const { message } = await Effect.runPromise(
    Effect.flip(createApp(sources, { ...HABITS, id: 'recipes' }, sdk())),
  );
  expect(message).toContain('There is already something in');
});
