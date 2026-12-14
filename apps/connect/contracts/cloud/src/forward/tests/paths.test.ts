import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  Bundle,
  BUNDLE_ENTRY,
  pluginBundlePath,
  pluginComputerPath,
  pluginFilePath,
  pluginLinkPath,
  readHubPath,
} from '../index.js';

describe('a Plugin’s routes on the Hub’s one Cloud origin', () => {
  it('names a Computer’s Plugin, its Bundle, its links and its files under /p/<plugin>/', () => {
    expect(pluginComputerPath('todos', 'c1', '/rpc')).toBe('/p/todos/c/c1/rpc');
    expect(pluginComputerPath('todos', 'c1', 'files/a.txt')).toBe(
      '/p/todos/c/c1/files/a.txt',
    );
    expect(pluginBundlePath('todos')).toBe('/p/todos/bundle.json');
    expect(pluginLinkPath('todos')).toBe('/p/todos/link');
    expect(pluginFilePath('todos', 'abc.def')).toBe('/p/todos/file/abc.def');
  });

  it('reads back every path it makes', () => {
    expect(
      readHubPath(pluginComputerPath('todos', 'c1', '/files/a b.mp4')),
    ).toEqual({
      _tag: 'Forward',
      plugin: 'todos',
      computer: 'c1',
      rest: '/files/a b.mp4',
    });
    expect(readHubPath('/p/todos/c/c1')).toEqual({
      _tag: 'Forward',
      plugin: 'todos',
      computer: 'c1',
      rest: '/',
    });
    expect(readHubPath('/p/todos/c/c1/rpc?x=1')).toEqual({
      _tag: 'Forward',
      plugin: 'todos',
      computer: 'c1',
      rest: '/rpc',
    });
    expect(readHubPath(pluginBundlePath('todos'))).toEqual({
      _tag: 'Bundle',
      plugin: 'todos',
    });
    expect(readHubPath(pluginLinkPath('todos'))).toEqual({
      _tag: 'Link',
      plugin: 'todos',
    });
    expect(readHubPath(pluginFilePath('todos', 'abc.def'))).toEqual({
      _tag: 'File',
      plugin: 'todos',
      token: 'abc.def',
    });
  });

  it('refuses a path that is not a Plugin’s, or leaves it', () => {
    for (const path of [
      '/p/connect/c/c1/rpc',
      '/p/Todos/c/c1/rpc',
      '/p/to--dos/c/c1/rpc',
      '/p/todos/c/c1/../../other/c/c1',
      '/p/todos/c/c1//rpc',
      '/p/todos/c/c1/a%2fb',
      '/p/todos/c/c%2f1/rpc',
      '/p/todos/c/c 1/rpc',
      '/p/todos/bundle.json/x',
      '/p/todos',
      '/plugins/todos/rpc',
      '/connect/computers',
    ])
      expect(readHubPath(path)).toBe(null);
  });

  it('reads a Bundle and refuses a file that leaves it', () => {
    const bundle = {
      name: 'todos',
      version: 'abc',
      entry: BUNDLE_ENTRY,
      files: [
        { path: 'index.html', sha256: 'a'.repeat(64), size: 10 },
        { path: 'ui/assets/x.js', sha256: 'b'.repeat(64), size: 0 },
      ],
    };
    expect(Schema.decodeUnknownSync(Bundle)(bundle)).toEqual(bundle);
    for (const path of ['../x', '/x', 'a//b', 'a\\b'])
      expect(() =>
        Schema.decodeUnknownSync(Bundle)({
          ...bundle,
          files: [{ path, sha256: 'a'.repeat(64), size: 1 }],
        }),
      ).toThrow();
  });
});
