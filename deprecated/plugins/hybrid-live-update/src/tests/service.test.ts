import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { LiveUpdatePlugin, Permission } from '../plugin.ts';
import { supportOf } from '../service.ts';

const plugin = (
  permission: Permission,
  afterAsking: Permission = permission,
  calls: Array<string> = [],
): LiveUpdatePlugin => ({
  support: () => Promise.resolve({ permission }),
  requestPermission: () => (
    calls.push('ask'),
    Promise.resolve({ permission: afterAsking })
  ),
  start: (timer) => (calls.push(`start ${timer.title}`), Promise.resolve()),
  end: () => (calls.push('end'), Promise.resolve()),
});

const read = (native: boolean, made: () => LiveUpdatePlugin) =>
  Effect.runPromise(supportOf(native, made));

describe('supportOf', () => {
  it('is unavailable outside the Android app, and never makes the plugin', async () => {
    const support = await read(false, () => {
      throw new Error('made');
    });
    expect(support).toMatchObject({
      _tag: 'Unavailable',
      reason: 'AndroidAppOnly',
    });
  });

  it('is denied when notifications are off', async () => {
    expect((await read(true, () => plugin('denied')))._tag).toBe('Denied');
  });

  it('asks, then is ready once allowed', async () => {
    const calls: Array<string> = [];
    const support = await read(true, () => plugin('prompt', 'granted', calls));
    if (support._tag !== 'NeedsPermission') throw new Error(support._tag);
    const after = await Effect.runPromise(support.request);
    if (after._tag !== 'Ready') throw new Error(after._tag);
    await Effect.runPromise(after.start({ title: 'Tea', endsAt: 1 }));
    await Effect.runPromise(after.end);
    expect(calls).toEqual(['ask', 'start Tea', 'end']);
  });

  it('is denied when the person says no', async () => {
    const support = await read(true, () => plugin('prompt', 'denied'));
    if (support._tag !== 'NeedsPermission') throw new Error(support._tag);
    expect((await Effect.runPromise(support.request))._tag).toBe('Denied');
  });
});
