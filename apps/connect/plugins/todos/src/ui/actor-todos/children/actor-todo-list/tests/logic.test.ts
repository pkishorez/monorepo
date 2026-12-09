import { describe, expect, it } from 'vitest';
import type { PluginComputers } from '@kestack/connect-plugin/ui';
import {
  changesOf,
  pickOf,
  placeKeysOf,
  placesOf,
} from '../logic/shared/index.ts';

const READY = { _tag: 'Ready' as const };

const computers = (online = true): PluginComputers => ({
  online,
  live: online,
  savedAt: 1_000,
  origins: {},
  computers: [
    { id: 'ada', name: 'Ada-MacBook', status: READY, reachable: true },
    { id: 'studio', name: 'Studio', status: READY, reachable: true },
    { id: 'nas', name: 'Basement NAS', status: READY, reachable: false },
  ],
});

const todo = (id: string, title: string, done = false) => ({
  id,
  title,
  done,
  createdAt: 1,
});

describe('the to-dos of every Computer', () => {
  it('names each Computer, reachable or not', () => {
    expect(placesOf(computers())).toEqual([
      { key: 'ada', computer: 'Ada-MacBook', reachable: true },
      { key: 'studio', computer: 'Studio', reachable: true },
      { key: 'nas', computer: 'Basement NAS', reachable: false },
    ]);
    expect(
      placesOf(computers(false)).map(({ reachable }) => reachable),
    ).toEqual([false, false, false]);
  });

  it('shows the Computer picked, else the one remembered, else the first reachable', () => {
    const places = placesOf(computers());
    expect(pickOf(places, ['nas', 'studio'])?.key).toBe('nas');
    expect(pickOf(places, [null, 'studio'])?.key).toBe('studio');
    expect(pickOf(places, ['ada/default', null])?.key).toBe('ada');
    expect(pickOf(placesOf(computers(false)), [null, null])?.key).toBe('ada');
    expect(pickOf([], [null, null])).toBeNull();
  });

  it('reads the reachable Computers live and the rest from what was saved', () => {
    expect(placeKeysOf(computers(), true)).toEqual(['ada', 'studio']);
    expect(placeKeysOf(computers(), false)).toEqual(['nas']);
    expect(placeKeysOf(computers(false), true)).toEqual([]);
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
