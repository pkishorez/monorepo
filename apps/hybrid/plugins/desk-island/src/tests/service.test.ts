import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { islandPage } from '../desktop.ts';
import type { DeskIslandPlugin, Timer } from '../plugin.ts';
import { supportOf } from '../service.ts';

const recording = () => {
  const calls: Array<string> = [];
  const plugin: DeskIslandPlugin = {
    start: (timer) => (calls.push(`start ${timer.title}`), Promise.resolve()),
    end: () => (calls.push('end'), Promise.resolve()),
  };
  return { calls, plugin };
};

describe('supportOf', () => {
  it('is unavailable outside the desktop app, and never makes the plugin', () => {
    const support = supportOf(false, () => {
      throw new Error('made');
    });
    expect(support).toMatchObject({
      _tag: 'Unavailable',
      reason: 'DesktopAppOnly',
    });
  });

  it('starts and ends the island in the desktop app', async () => {
    const { calls, plugin } = recording();
    const support = supportOf(true, () => plugin);
    if (support._tag !== 'Ready') throw new Error(support._tag);
    await Effect.runPromise(support.start({ title: 'Tea', endsAt: 1 }));
    await Effect.runPromise(support.end);
    expect(calls).toEqual(['start Tea', 'end']);
  });

  it('fails with the plugin’s message', async () => {
    const support = supportOf(true, () => ({
      start: () => Promise.reject(new Error('no screen')),
      end: () => Promise.resolve(),
    }));
    if (support._tag !== 'Ready') throw new Error(support._tag);
    const error = await Effect.runPromise(
      Effect.flip(support.start({ title: 'Tea', endsAt: 1 })),
    );
    expect(error.message).toBe('no screen');
  });
});

describe('islandPage', () => {
  it('escapes the title', () => {
    const timer: Timer = { title: '<b>Tea</b>', endsAt: 5 };
    expect(islandPage(timer)).toContain('&#60;b&#62;Tea&#60;/b&#62;');
    expect(islandPage(timer)).toContain('const endsAt = 5;');
  });
});
