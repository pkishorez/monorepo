import { describe, expect, it } from 'vitest';
import {
  askedOver,
  type Computer,
  describeStatus,
  freshAccount,
  instancesOf,
  listedOver,
  type PluginStatus,
  settledOver,
} from '../logic/shared/index.ts';

const HASH = 'a'.repeat(64);

const computer = (id: string, names: ReadonlyArray<string>): Computer => ({
  id,
  name: id,
  url: `https://${id}.test`,
  key: 'key',
  lastSeen: 0,
  outdated: false,
  instances: names.map((name) => ({
    plugin: 'todos',
    name,
    runner: 'process',
    running: true,
    hash: HASH,
    status: null,
  })),
  busy: [],
});

describe("the Account's Instances", () => {
  it('lists every Instance of a Plugin across Computers', () => {
    const account = listedOver(
      freshAccount('ada'),
      [computer('home', ['default', 'work']), computer('away', ['default'])],
      [],
      1,
    );
    expect(
      instancesOf(account, 'todos').map(
        ({ computer: on, instance }) => `${on.id}:${instance.name}`,
      ),
    ).toEqual(['home:default', 'home:work', 'away:default']);
    expect(instancesOf(account, 'bot')).toEqual([]);
  });

  it('keeps an Instance busy across a new list until its change settles', () => {
    const listed = listedOver(
      freshAccount('ada'),
      [computer('home', [])],
      [],
      1,
    );
    const asked = askedOver(listed, 'home', 'todos/work');
    const again = listedOver(asked, [computer('home', ['work'])], [], 2);
    expect(again.computers[0]!.busy).toEqual(['todos/work']);
    expect(settledOver(again, 'home', 'todos/work').computers[0]!.busy).toEqual(
      [],
    );
  });
});

describe('describeStatus', () => {
  it('says each Plugin Status in a line', () => {
    const statuses: ReadonlyArray<PluginStatus | null> = [
      null,
      { _tag: 'Preparing' },
      { _tag: 'Starting', line: null },
      { _tag: 'Starting', line: 'opening its to-dos' },
      { _tag: 'Ready' },
      { _tag: 'Failed', why: 'Docker is not available' },
      { _tag: 'Stopped' },
    ];
    expect(statuses.map(describeStatus)).toEqual([
      'Waiting for it to report',
      'Preparing',
      'Starting',
      'Starting: opening its to-dos',
      'Ready',
      'Failed: Docker is not available',
      'Stopped',
    ]);
  });
});
