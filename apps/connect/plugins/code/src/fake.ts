import { Plugin } from '@kestack/connect/plugin';
import { type FakeOptions, fakeEdges } from './edges/fake.ts';
import { CodePlugin } from './plugin.ts';
import { serveCode } from './serve/index.ts';

export { fakeEdges } from './edges/fake.ts';
export { fakeGit } from './edges/git/fake.ts';
export type { FakeOptions } from './edges/fake.ts';
export type { FakeRepo } from './edges/git/fake.ts';

export const fakeServerWith = (options: FakeOptions = {}) =>
  Plugin.server(CodePlugin, serveCode(fakeEdges(options)));

export const fakeServer = fakeServerWith();
