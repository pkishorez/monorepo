import { describe, expect, it } from 'vitest';
import { NOTHING_SAVED, type Saved } from '../../../logic/shared/index.ts';
import { instancesFor, sameInstances } from '../logic/shared/index.ts';

const NOW = 1_800_000_000_000;

const saved = (live: boolean, names: ReadonlyArray<string>): Saved => ({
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
        plugin: 'todos',
        name,
        runner: 'process',
        running: true,
        hash: 'a'.repeat(64),
        status: { _tag: 'Ready' },
      })),
    },
  ],
  savedAt: NOW,
  live,
});

describe('PluginLinks.instances', () => {
  it('says nothing before any copy is read', () => {
    expect(
      instancesFor({ ...NOTHING_SAVED, account: 'acct-1' }, 'todos'),
    ).toBeNull();
  });

  it('hands the saved copy as not live, and only a fresh Cloud answer as live', () => {
    const first = instancesFor(saved(false, ['default', 'work']), 'todos')!;
    expect(first.live).toBe(false);
    expect(first.instances.map(({ name }) => name)).toEqual([
      'default',
      'work',
    ]);
    expect(first.instances.every(({ reachable }) => !reachable)).toBe(true);
    const answered = instancesFor(saved(true, ['default']), 'todos')!;
    expect(answered.live).toBe(true);
    expect(answered.savedAt).toBe(NOW);
    expect(answered.instances.map(({ name }) => name)).toEqual(['default']);
  });

  it('tells the same list again when it turns live, so a Plugin UI hears the Cloud confirm it', () => {
    const saved_ = instancesFor(saved(false, ['default']), 'todos')!;
    const live = instancesFor(saved(true, ['default']), 'todos')!;
    expect(sameInstances(saved_, live)).toBe(false);
    expect(
      sameInstances(live, instancesFor(saved(true, ['default']), 'todos')!),
    ).toBe(true);
  });
});
