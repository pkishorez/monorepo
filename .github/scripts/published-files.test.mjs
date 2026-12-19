import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, unshipped } from './published-files.mjs';

const door = (path) => ({
  '@kestack/source': `./src/${path}.ts`,
  types: `./dist/${path}.d.ts`,
  default: `./dist/${path}.js`,
});

test('an export may point into any folder the package ships', () => {
  const pkg = {
    name: 'a',
    files: ['dist/', 'src/', '!src/**/tests/**'],
    exports: { '.': door('index'), './ui/*': door('ui/*/index'), './x': null },
  };
  assert.deepEqual(unshipped(pkg), []);
});

test('an export into a folder not shipped is named', () => {
  const pkg = { name: 'a', files: ['dist/'], exports: { '.': door('index') } };
  assert.deepEqual(unshipped(pkg), ['a: . → ./src/index.ts']);
});

test('every published package ships what its exports point at', () => {
  assert.deepEqual(check(new URL('../..', import.meta.url).pathname), []);
});
