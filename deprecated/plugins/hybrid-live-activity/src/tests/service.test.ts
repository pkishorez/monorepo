import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { LiveActivityPlugin } from '../plugin.ts';
import { supportOf } from '../service.ts';

const plugin = (
  answer: Awaited<ReturnType<LiveActivityPlugin['support']>>,
  calls: Array<string> = [],
): LiveActivityPlugin => ({
  support: () => Promise.resolve(answer),
  start: (timer) => (calls.push(`start ${timer.title}`), Promise.resolve()),
  end: () => (calls.push('end'), Promise.resolve()),
});

const read = (native: boolean, made: () => LiveActivityPlugin) =>
  Effect.runPromise(supportOf(native, made));

describe('supportOf', () => {
  it('is unavailable outside the iOS app, and never makes the plugin', async () => {
    const support = await read(false, () => {
      throw new Error('made');
    });
    expect(support).toMatchObject({
      _tag: 'Unavailable',
      reason: 'IosAppOnly',
    });
  });

  it('is unavailable before iOS 16.2', async () => {
    const support = await read(true, () =>
      plugin({ enabled: false, tooOld: true }),
    );
    expect(support).toMatchObject({ _tag: 'Unavailable', reason: 'IosTooOld' });
  });

  it('is turned off when the person turned Live Activities off', async () => {
    const support = await read(true, () => plugin({ enabled: false }));
    expect(support._tag).toBe('TurnedOff');
  });

  it('starts and ends the activity when on', async () => {
    const calls: Array<string> = [];
    const support = await read(true, () => plugin({ enabled: true }, calls));
    if (support._tag !== 'Ready') throw new Error(support._tag);
    await Effect.runPromise(support.start({ title: 'Tea', endsAt: 1 }));
    await Effect.runPromise(support.end);
    expect(calls).toEqual(['start Tea', 'end']);
  });
});
