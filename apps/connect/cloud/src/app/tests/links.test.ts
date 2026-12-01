import { describe, expect, it } from 'vitest';
import {
  instancesFor,
  plugins,
  NOTHING_SAVED,
  type Saved,
  sameInstances,
} from '../logic/shared/index.ts';

const NOW = 1_800_000_000_000;

const saved = (
  live: boolean,
  names: ReadonlyArray<string>,
  plugin = 'todos',
): Saved => ({
  ...NOTHING_SAVED,
  account: 'acct-1',
  heard: true,
  online: live,
  computers: [
    {
      id: 'ada',
      name: 'Ada-MacBook',
      version: '0.1.0',
      url: 'https://ada.example',
      key: 'key',
      lastSeen: NOW,
      outdated: false,
      instances: names.map((name) => ({
        plugin,
        name,
        runner: 'process',
        running: name !== 'stopped',
        hash: 'a'.repeat(64),
        status: { _tag: 'Ready' },
      })),
    },
  ],
  savedAt: NOW,
  live,
});

describe('the App’s list of Plugin UIs', () => {
  it('keys each by its own name, the name its Routes carry', () => {
    for (const [key, ui] of Object.entries(plugins)) expect(ui.name).toBe(key);
  });
});

describe('the Instances a Plugin UI reads', () => {
  it('says nothing before any copy is read', () => {
    expect(
      instancesFor({ ...NOTHING_SAVED, account: 'acct-1' }, 'todos'),
    ).toBeNull();
  });

  it('hands no Computer at all once signed out, so no page keeps the last Account’s', () => {
    const out = instancesFor(
      { ...saved(true, ['default']), account: null },
      'todos',
    )!;
    expect(out.computers).toEqual([]);
    expect(out.origins).toEqual({});
  });

  it('lists every Computer, with only this Plugin’s Instances on it', () => {
    const listed = instancesFor(saved(true, ['default', 'work']), 'todos')!;
    expect(listed.computers).toEqual([
      {
        id: 'ada',
        name: 'Ada-MacBook',
        reachable: true,
        instances: [
          { name: 'default', status: { _tag: 'Ready' }, reachable: true },
          { name: 'work', status: { _tag: 'Ready' }, reachable: true },
        ],
      },
    ]);
    const other = instancesFor(saved(true, ['default'], 'bot'), 'todos')!;
    expect(other.computers[0]!.instances).toEqual([]);
  });

  it('hands the saved copy as not live and unreachable, and only a fresh Cloud answer as live', () => {
    const copy = instancesFor(saved(false, ['default']), 'todos')!;
    expect(copy.live).toBe(false);
    expect(copy.online).toBe(false);
    expect(copy.computers[0]!.reachable).toBe(false);
    expect(copy.computers[0]!.instances[0]!.reachable).toBe(false);
    expect(instancesFor(saved(true, ['default']), 'todos')!.live).toBe(true);
  });

  it('shows a stopped Instance as Stopped, never reachable', () => {
    const listed = instancesFor(saved(true, ['stopped']), 'todos')!;
    expect(listed.computers[0]!.instances[0]).toEqual({
      name: 'stopped',
      status: { _tag: 'Stopped' },
      reachable: false,
    });
  });

  it('hands no Key, and each Computer’s tunnel URL only while it is reachable', () => {
    const live = instancesFor(saved(true, []), 'todos')!;
    expect(JSON.stringify(live)).not.toContain('"key"');
    expect(live.origins).toEqual({ ada: 'https://ada.example' });
    expect(instancesFor(saved(false, []), 'todos')!.origins).toEqual({
      ada: null,
    });
  });

  it('tells the same list again only when more than the time changed', () => {
    const first = instancesFor(saved(true, ['default']), 'todos')!;
    expect(sameInstances(first, { ...first, savedAt: NOW + 3_000 })).toBe(true);
    expect(
      sameInstances(first, instancesFor(saved(false, ['default']), 'todos')!),
    ).toBe(false);
  });
});
