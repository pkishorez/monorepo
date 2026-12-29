import { Schema } from 'effect';
import { expect, it } from 'vitest';
import { CONNECT } from '../../connect/index.ts';
import { AppPackage, appManifest } from '../index.ts';

const found = {
  connect: {
    id: 'todos',
    name: 'Todos',
    icon: 'check',
    description: 'What to do, on your own Computer',
  },
};

it('names the App from its package, with the Connect its SDK is for, and not how a Local App is built', () => {
  expect(
    appManifest({
      connect: { ...found.connect, local: { build: 'make', output: 'out' } },
    }),
  ).toEqual({ ...found.connect, connect: CONNECT });
});

it('refuses an id that cannot be a path', () => {
  expect(() =>
    Schema.decodeUnknownSync(AppPackage)({
      connect: { ...found.connect, id: 'My Todos' },
    }),
  ).toThrow();
});
