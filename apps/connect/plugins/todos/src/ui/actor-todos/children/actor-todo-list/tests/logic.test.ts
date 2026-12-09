import { describe, expect, it } from 'vitest';
import type { PluginInstances } from '@kestack/connect-plugin/ui';
import {
  changesOf,
  instanceLabelOf,
  pickOf,
  placeKeysOf,
  placesOf,
} from '../logic/shared/index.ts';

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
  it('names each Instance and its Computer, reachable or not', () => {
    expect(placesOf(instances())).toEqual([
      {
        key: 'ada/work',
        name: 'work',
        computer: 'Ada-MacBook',
        computerId: 'ada',
        reachable: true,
      },
      {
        key: 'ada/home',
        name: 'home',
        computer: 'Ada-MacBook',
        computerId: 'ada',
        reachable: true,
      },
      {
        key: 'nas/default',
        name: 'default',
        computer: 'Basement NAS',
        computerId: 'nas',
        reachable: false,
      },
    ]);
  });

  it('shows the Instance picked, else the one remembered, else the first reachable', () => {
    const places = placesOf(instances());
    expect(pickOf(places, ['nas/default', 'ada/home'])?.key).toBe(
      'nas/default',
    );
    expect(pickOf(places, [null, 'ada/home'])?.key).toBe('ada/home');
    expect(pickOf(places, ['gone/default', null])?.key).toBe('ada/work');
    expect(pickOf(placesOf(instances(false)), [null, null])?.key).toBe(
      'ada/work',
    );
    expect(pickOf([], [null, null])).toBeNull();
  });

  it('names the Instance only where its Computer has more than one', () => {
    const places = placesOf(instances());
    const [work, , nas] = places;
    expect(instanceLabelOf(places, work!)).toBe('work');
    expect(instanceLabelOf(places, nas!)).toBeNull();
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
