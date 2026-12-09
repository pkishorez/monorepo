import { Result, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { VersionLogJson } from '@kestack/connect-plugin/version-log';
import {
  officialEntryOf,
  pluginsOf,
  pluginsOn,
  ran,
  turnedOff,
  turnedOn,
} from '../real/index.js';

const entry = (letter: string, enabledByDefault: boolean) => ({
  hash: letter.repeat(64),
  url: `https://files.test/${letter}`,
  minCli: '0.0.6',
  enabledByDefault,
  about: `About ${letter}.`,
  mcp: letter === 'a',
});

const CATALOG = { code: entry('a', true), notes: entry('b', false) };

const NOTHING = { plugins: [], turnedOff: [] };

const listed = (kept: Parameters<typeof pluginsOn>[1]) =>
  pluginsOn(CATALOG, kept).map(({ plugin, runner, running }) => ({
    plugin,
    runner,
    running,
  }));

const ok = <A, E>(result: Result.Result<A, E>): A => {
  if (Result.isFailure(result))
    throw new Error(`expected success, got ${String(result.failure)}`);
  return result.success;
};

const failed = <A, E>(result: Result.Result<A, E>): E => {
  if (Result.isSuccess(result)) throw new Error('expected a failure');
  return result.failure;
};

describe('the Plugins on a Computer', () => {
  it('are every Plugin on by default, with nothing kept', () => {
    expect(listed(NOTHING)).toEqual([
      { plugin: 'code', runner: 'process', running: true },
    ]);
  });

  it('keeps one turned off off, and brings it back when turned on again', () => {
    const off = ok(turnedOff(CATALOG, NOTHING, 'code'));
    expect(off.turnedOff).toEqual(['code']);
    expect(listed(off)).toEqual([]);
    const back = ok(
      turnedOn(CATALOG, off, { plugin: 'code', runner: 'docker' }),
    );
    expect(back.turnedOff).toEqual([]);
    expect(listed(back)).toEqual([
      { plugin: 'code', runner: 'docker', running: true },
    ]);
  });

  it('ignores a Plugin no longer in the Collection', () => {
    expect(
      listed({
        plugins: [
          { plugin: 'gone', runner: 'process', running: true },
          { plugin: 'notes', runner: 'process', running: true },
        ],
        turnedOff: [],
      }),
    ).toEqual([
      { plugin: 'code', runner: 'process', running: true },
      { plugin: 'notes', runner: 'process', running: true },
    ]);
  });

  it('carries each one’s Version', () => {
    expect(pluginsOn(CATALOG, NOTHING)[0]!.entry).toBe(CATALOG.code);
  });
});

describe('turning a Plugin on', () => {
  it('turns it on running, on the Runner asked for', () => {
    const kept = ok(
      turnedOn(CATALOG, NOTHING, { plugin: 'notes', runner: 'docker' }),
    );
    expect(listed(kept)).toEqual([
      { plugin: 'code', runner: 'process', running: true },
      { plugin: 'notes', runner: 'docker', running: true },
    ]);
  });

  it('changes the Runner of one already on, keeping it stopped if it was', () => {
    const stopped = ok(ran(CATALOG, NOTHING, 'code', false));
    const moved = ok(
      turnedOn(CATALOG, stopped, { plugin: 'code', runner: 'docker' }),
    );
    expect(listed(moved)).toEqual([
      { plugin: 'code', runner: 'docker', running: false },
    ]);
  });

  it('refuses a Plugin not in the Collection', () => {
    expect(
      failed(turnedOn(CATALOG, NOTHING, { plugin: 'gone', runner: 'process' })),
    ).toMatchObject({ _tag: 'PluginNotFound', name: 'gone' });
  });
});

describe('stopping, starting and turning off a Plugin', () => {
  it('stops and starts one, one on by default too, keeping its Runner', () => {
    const stopped = ok(ran(CATALOG, NOTHING, 'code', false));
    expect(listed(stopped)).toEqual([
      { plugin: 'code', runner: 'process', running: false },
    ]);
    const started = ok(ran(CATALOG, stopped, 'code', true));
    expect(listed(started)[0]!.running).toBe(true);
    expect(started.plugins[0]).not.toHaveProperty('entry');
  });

  it('turns one off, leaving the others', () => {
    const kept = ok(
      turnedOn(CATALOG, NOTHING, { plugin: 'notes', runner: 'process' }),
    );
    const off = ok(turnedOff(CATALOG, kept, 'notes'));
    expect(listed(off)).toEqual(listed(NOTHING));
    expect(off.turnedOff).toEqual(['notes']);
  });

  it('refuses a Plugin that is off, or not in the Collection', () => {
    for (const change of [
      turnedOff(CATALOG, NOTHING, 'notes'),
      ran(CATALOG, NOTHING, 'notes', false),
    ])
      expect(failed(change)).toMatchObject({ _tag: 'PluginOff' });
    expect(failed(ran(CATALOG, NOTHING, 'gone', true))).toMatchObject({
      _tag: 'PluginNotFound',
      name: 'gone',
    });
  });
});

describe('the Collection', () => {
  const LOG = Schema.decodeUnknownSync(VersionLogJson)(
    JSON.stringify({
      name: 'notes',
      enabledByDefault: true,
      versions: [
        {
          hash: 'a'.repeat(64),
          line: 'The first',
          minCli: '0.0.6',
          about: 'Old notes.',
          mcp: false,
        },
        {
          hash: 'b'.repeat(64),
          line: 'Needs a newer CLI',
          minCli: '0.1.0',
          about: 'Notes kept on each Computer.',
          mcp: true,
        },
      ],
    }),
  );

  it('offers a Plugin at its latest Version, in the Cloud registry at the origin, with its line, Minimum CLI, about and MCP', () => {
    expect(officialEntryOf(LOG, 'https://connect.test/')).toEqual({
      hash: 'b'.repeat(64),
      line: 'Needs a newer CLI',
      url: 'https://connect.test',
      minCli: '0.1.0',
      enabledByDefault: true,
      about: 'Notes kept on each Computer.',
      mcp: true,
      title: 'notes',
      uses: [],
      files: {},
      owner: null,
    });
  });

  it('takes its title, what it uses and its files from its build', () => {
    expect(
      officialEntryOf(LOG, 'https://connect.test', {
        name: 'notes',
        title: 'Notes',
        about: 'Notes kept on each Computer.',
        uses: ['todos'],
        mcp: true,
        minCli: '0.1.0',
        files: { 'ui.mjs': 'c'.repeat(64) },
      }),
    ).toMatchObject({
      title: 'Notes',
      uses: ['todos'],
      files: { 'ui.mjs': 'c'.repeat(64) },
    });
  });

  it('lists every Plugin by name, as the Hub sees it', () => {
    expect(
      pluginsOf(CATALOG).map(({ name, minCli, about }) => ({
        name,
        minCli,
        about,
      })),
    ).toEqual([
      { name: 'code', minCli: '0.0.6', about: 'About a.' },
      { name: 'notes', minCli: '0.0.6', about: 'About b.' },
    ]);
  });

  it('lists each Plugin with its title and what it uses, its name and nothing when the Collection has neither', () => {
    expect(
      pluginsOf({
        ...CATALOG,
        board: { ...entry('c', false), title: 'Board', uses: '*' },
      }).map(({ name, title, uses }) => ({ name, title, uses })),
    ).toEqual([
      { name: 'board', title: 'Board', uses: '*' },
      { name: 'code', title: 'code', uses: [] },
      { name: 'notes', title: 'notes', uses: [] },
    ]);
  });
});
