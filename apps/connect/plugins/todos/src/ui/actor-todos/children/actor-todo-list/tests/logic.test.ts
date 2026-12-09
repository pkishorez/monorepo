import { describe, expect, it } from 'vitest';
import type { PluginInstances } from '@kestack/connect-plugin/ui';
import { changesOf, placeKeysOf, placesOf } from '../logic/shared/index.ts';

const instances = (online = true): PluginInstances => ({
  online,
  live: online,
  savedAt: 1_000,
  origins: {},
  computers: [
    {
      id: 'ada',
      name: 'Ada-MacBook',
      reachable: true,
      instances: [
        { name: 'work', status: { _tag: 'Ready' }, reachable: true },
        { name: 'home', status: { _tag: 'Ready' }, reachable: true },
      ],
    },
    {
      id: 'nas',
      name: 'Basement NAS',
      reachable: false,
      instances: [
        { name: 'default', status: { _tag: 'Ready' }, reachable: false },
      ],
    },
  ],
});

const todo = (id: string, title: string, done = false) => ({
  id,
  title,
  done,
  createdAt: 1,
});

describe('the to-dos of every Instance', () => {
  it('labels each Instance by its Computer, adding its name only beside another', () => {
    expect(placesOf(instances())).toEqual([
      {
        key: 'ada/work',
        label: 'Ada-MacBook · work',
        computer: 'Ada-MacBook',
        reachable: true,
      },
      {
        key: 'ada/home',
        label: 'Ada-MacBook · home',
        computer: 'Ada-MacBook',
        reachable: true,
      },
      {
        key: 'nas/default',
        label: 'Basement NAS',
        computer: 'Basement NAS',
        reachable: false,
      },
    ]);
  });

  it('reads the reachable Instances live and the rest from what was saved', () => {
    expect(placeKeysOf(instances(), true)).toEqual(['ada/work', 'ada/home']);
    expect(placeKeysOf(instances(), false)).toEqual(['nas/default']);
    expect(placeKeysOf(instances(false), true)).toEqual([]);
    expect(placeKeysOf(null, true)).toEqual([]);
  });

  it('keeps only what changed in a watched list, and what left it', () => {
    const first = changesOf({}, [todo('a', 'One'), todo('b', 'Two')]);
    expect(first.changed.map(({ id }) => id)).toEqual(['a', 'b']);
    const next = changesOf(first.seen, [todo('a', 'One', true)]);
    expect(next.changed.map(({ id }) => id)).toEqual(['a']);
    expect(next.gone).toEqual(['b']);
    expect(changesOf(next.seen, [todo('a', 'One', true)]).changed).toEqual([]);
  });
});
