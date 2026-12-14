import { Effect, Exit } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  nameOfSource,
  parseSource,
  type PluginSource,
  sourceText,
} from '../index.js';

const read = (text: string) => Effect.runSync(parseSource(text));

const refused = (text: string) =>
  Exit.isFailure(Effect.runSyncExit(parseSource(text)));

describe('a Plugin source', () => {
  it('reads a GitHub address', () => {
    expect(read('github.com/pkishorez/monorepo#todos')).toEqual({
      _tag: 'GitHub',
      owner: 'pkishorez',
      repo: 'monorepo',
      plugin: 'todos',
    });
  });

  it('reads a GitHub address written as a URL', () => {
    for (const text of [
      'https://github.com/ada/plugins#my-notes',
      'https://github.com/ada/plugins.git#my-notes',
      ' github.com/ada/plugins/#my-notes ',
    ])
      expect(read(text)).toEqual({
        _tag: 'GitHub',
        owner: 'ada',
        repo: 'plugins',
        plugin: 'my-notes',
      });
  });

  it('reads a local folder', () => {
    for (const [text, path] of [
      ['/home/ada/plugins/todos', '/home/ada/plugins/todos'],
      ['./plugins/todos/', './plugins/todos'],
      ['../todos', '../todos'],
      ['~/plugins/todos', '~/plugins/todos'],
      ['/', '/'],
    ] as const)
      expect(read(text)).toEqual({ _tag: 'Folder', path });
  });

  it('refuses anything else', () => {
    for (const text of [
      '',
      'todos',
      'github.com/ada/plugins',
      'github.com/ada#todos',
      'github.com/ada/plugins#Todos',
      'github.com/ada/plugins#to dos',
      'github.com/-ada/plugins#todos',
      'github.com/ada/..#todos',
      'gitlab.com/ada/plugins#todos',
      'http://github.com/ada/plugins#todos',
      'plugins/todos',
    ])
      expect(refused(text)).toBe(true);
  });

  it('writes back what it reads', () => {
    const sources: ReadonlyArray<PluginSource> = [
      { _tag: 'GitHub', owner: 'ada', repo: 'plugins', plugin: 'notes' },
      { _tag: 'Folder', path: './plugins/todos' },
    ];
    for (const source of sources)
      expect(read(sourceText(source))).toEqual(source);
  });

  it("names the Plugin a Source holds: its GitHub address's, or its folder's", () => {
    expect(nameOfSource(read('github.com/ada/plugins#notes'))).toBe('notes');
    expect(nameOfSource(read('./plugins/todos/'))).toBe('todos');
    expect(nameOfSource(read('~/Code/My Plugin'))).toBeNull();
  });
});
