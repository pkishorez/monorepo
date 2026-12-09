import { Result, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { ReleaseLogJson } from '@kestack/connect-plugin/release-log';
import {
  added,
  catalogEntryOf,
  instancesOn,
  pluginsOf,
  ran,
  removed,
} from '../real/index.js';

const entry = (letter: string, enabledByDefault: boolean) => ({
  hash: letter.repeat(64),
  url: `https://files.test/${letter}`,
  minConnect: '0.0.6',
  enabledByDefault,
  about: `About ${letter}.`,
  mcp: letter === 'a',
});

const CATALOG = { code: entry('a', true), notes: entry('b', false) };

const NOTHING = { instances: [], deletedDefaults: [] };

const named = (kept: Parameters<typeof instancesOn>[1]) =>
  instancesOn(CATALOG, kept).map(({ plugin, name, runner, running }) => ({
    plugin,
    name,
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

describe('the Instances on a Computer', () => {
  it('are the default Instance of every Plugin enabled by default, with nothing kept', () => {
    expect(named(NOTHING)).toEqual([
      { plugin: 'code', name: 'default', runner: 'process', running: true },
    ]);
  });

  it('keeps a deleted default deleted, and brings it back when added again', () => {
    const deleted = ok(
      removed(CATALOG, NOTHING, { plugin: 'code', name: 'default' }),
    );
    expect(deleted.deletedDefaults).toEqual(['code']);
    expect(named(deleted)).toEqual([]);
    const back = ok(
      added(CATALOG, deleted, {
        plugin: 'code',
        name: 'default',
        runner: 'docker',
      }),
    );
    expect(back.deletedDefaults).toEqual([]);
    expect(named(back)).toEqual([
      { plugin: 'code', name: 'default', runner: 'docker', running: true },
    ]);
  });

  it('ignores an Instance of a Plugin no longer in the Catalog', () => {
    expect(
      named({
        instances: [
          { plugin: 'gone', name: 'default', runner: 'process', running: true },
          { plugin: 'notes', name: 'work', runner: 'process', running: true },
        ],
        deletedDefaults: [],
      }),
    ).toEqual([
      { plugin: 'code', name: 'default', runner: 'process', running: true },
      { plugin: 'notes', name: 'work', runner: 'process', running: true },
    ]);
  });

  it('carries each one’s Release', () => {
    expect(instancesOn(CATALOG, NOTHING)[0]!.entry).toBe(CATALOG.code);
  });
});

describe('adding an Instance', () => {
  it('adds it running, on the Runner asked for', () => {
    const kept = ok(
      added(CATALOG, NOTHING, {
        plugin: 'notes',
        name: 'work-2',
        runner: 'docker',
      }),
    );
    expect(named(kept)).toEqual([
      { plugin: 'code', name: 'default', runner: 'process', running: true },
      { plugin: 'notes', name: 'work-2', runner: 'docker', running: true },
    ]);
  });

  it('refuses a name that is not lowercase letters, digits and dashes', () => {
    for (const name of ['', 'Work', 'my work', '-work', 'a/b', 'x'.repeat(64)])
      expect(
        failed(
          added(CATALOG, NOTHING, { plugin: 'notes', name, runner: 'process' }),
        ),
      ).toMatchObject({ _tag: 'InvalidInstanceName', name });
  });

  it('refuses a name its Plugin already has on the Computer, the implicit default too', () => {
    const kept = ok(
      added(CATALOG, NOTHING, {
        plugin: 'notes',
        name: 'work',
        runner: 'process',
      }),
    );
    expect(
      failed(
        added(CATALOG, kept, {
          plugin: 'notes',
          name: 'work',
          runner: 'docker',
        }),
      ),
    ).toMatchObject({ _tag: 'InstanceExists', plugin: 'notes', name: 'work' });
    expect(
      failed(
        added(CATALOG, kept, {
          plugin: 'code',
          name: 'default',
          runner: 'process',
        }),
      ),
    ).toMatchObject({ _tag: 'InstanceExists', plugin: 'code' });
    expect(
      Result.isSuccess(
        added(CATALOG, kept, {
          plugin: 'code',
          name: 'work',
          runner: 'process',
        }),
      ),
    ).toBe(true);
  });

  it('refuses a Plugin not in the Catalog', () => {
    expect(
      failed(
        added(CATALOG, NOTHING, {
          plugin: 'gone',
          name: 'a',
          runner: 'process',
        }),
      ),
    ).toMatchObject({ _tag: 'PluginNotFound', name: 'gone' });
  });
});

describe('stopping, starting and deleting an Instance', () => {
  it('stops and starts one, the implicit default too, keeping its Runner', () => {
    const stopped = ok(
      ran(CATALOG, NOTHING, { plugin: 'code', name: 'default' }, false),
    );
    expect(named(stopped)).toEqual([
      { plugin: 'code', name: 'default', runner: 'process', running: false },
    ]);
    expect(instancesOn(CATALOG, stopped)).toHaveLength(1);
    const started = ok(
      ran(CATALOG, stopped, { plugin: 'code', name: 'default' }, true),
    );
    expect(named(started)[0]!.running).toBe(true);
    expect(started.instances[0]).not.toHaveProperty('entry');
  });

  it('deletes one, leaving the others', () => {
    const kept = ok(
      added(CATALOG, NOTHING, {
        plugin: 'notes',
        name: 'work',
        runner: 'process',
      }),
    );
    const deleted = ok(
      removed(CATALOG, kept, { plugin: 'notes', name: 'work' }),
    );
    expect(named(deleted)).toEqual(named(NOTHING));
    expect(deleted.deletedDefaults).toEqual([]);
  });

  it('refuses an Instance the Computer does not have, or a Plugin not in the Catalog', () => {
    for (const change of [
      removed(CATALOG, NOTHING, { plugin: 'notes', name: 'default' }),
      ran(CATALOG, NOTHING, { plugin: 'code', name: 'work' }, false),
    ])
      expect(failed(change)).toMatchObject({ _tag: 'InstanceNotFound' });
    expect(
      failed(ran(CATALOG, NOTHING, { plugin: 'gone', name: 'default' }, true)),
    ).toMatchObject({ _tag: 'PluginNotFound', name: 'gone' });
  });
});

describe('the Catalog', () => {
  const LOG = Schema.decodeUnknownSync(ReleaseLogJson)(
    JSON.stringify({
      name: 'notes',
      enabledByDefault: true,
      releases: [
        {
          hash: 'a'.repeat(64),
          line: 'The first',
          minConnect: '0.0.6',
          about: 'Old notes.',
          mcp: false,
        },
        {
          hash: 'b'.repeat(64),
          line: 'Needs a newer ke-connect',
          minConnect: '0.1.0',
          about: 'Notes kept on each Computer.',
          mcp: true,
        },
      ],
    }),
  );

  it('offers a Plugin at its latest Release, in the Cloud registry at the origin, with its line, minConnect, about and MCP', () => {
    expect(catalogEntryOf(LOG, 'https://connect.test/')).toEqual({
      hash: 'b'.repeat(64),
      line: 'Needs a newer ke-connect',
      url: 'https://connect.test',
      minConnect: '0.1.0',
      enabledByDefault: true,
      about: 'Notes kept on each Computer.',
      mcp: true,
      title: 'notes',
      uses: [],
      files: {},
    });
  });

  it('takes its title, what it uses and its files from its Package', () => {
    expect(
      catalogEntryOf(LOG, 'https://connect.test', {
        name: 'notes',
        title: 'Notes',
        about: 'Notes kept on each Computer.',
        uses: ['todos'],
        mcp: true,
        minConnect: '0.1.0',
        files: { 'ui.mjs': 'c'.repeat(64) },
      }),
    ).toMatchObject({
      title: 'Notes',
      uses: ['todos'],
      files: { 'ui.mjs': 'c'.repeat(64) },
    });
  });

  it('lists every Plugin by name, as the App sees it', () => {
    expect(
      pluginsOf(CATALOG).map(({ name, minConnect, about }) => ({
        name,
        minConnect,
        about,
      })),
    ).toEqual([
      { name: 'code', minConnect: '0.0.6', about: 'About a.' },
      { name: 'notes', minConnect: '0.0.6', about: 'About b.' },
    ]);
  });

  it('lists each Plugin with its title and what it uses, its name and nothing when the Catalog has neither', () => {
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
