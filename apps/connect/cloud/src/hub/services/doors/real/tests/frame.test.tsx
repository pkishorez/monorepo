import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deliver, keep } from '../frame.ts';

const HUB = 'https://connect.kishore.app';

const DOOR = 'https://todos-plugin.kishore.app';

const frames = () => [...document.querySelectorAll('iframe')];

const answers = (data: unknown, origin = DOOR) =>
  dispatchEvent(
    new MessageEvent('message', {
      data,
      origin,
      source: frames()[0]!.contentWindow,
    }),
  );

const ending = (ask: Effect.Effect<void, string>) =>
  Effect.runPromise(
    Effect.match(ask, { onSuccess: () => 'done', onFailure: (why) => why }),
  );

beforeEach(() => {
  vi.stubGlobal('location', new URL(HUB));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('an app’s page asked out of sight', () => {
  it('keeps its code, and is gone once it answers', async () => {
    const asked = ending(keep('todos'));
    await vi.waitFor(() => expect(frames()).toHaveLength(1));
    expect(frames()[0]!.hidden).toBe(true);
    expect(frames()[0]!.src).toBe(`${DOOR}/#keep`);
    answers({ _tag: 'Kept' }, 'https://evil.test');
    answers({ _tag: 'FrameOpening' });
    expect(frames()).toHaveLength(1);
    answers({ _tag: 'Kept' });
    expect(await asked).toBe('done');
    expect(frames()).toHaveLength(0);
  });

  it('is gone too when it fails, and says why', async () => {
    const asked = ending(keep('todos'));
    await vi.waitFor(() => expect(frames()).toHaveLength(1));
    answers({ _tag: 'KeepFailed', why: 'offline' });
    expect(await asked).toBe('offline');
    expect(frames()).toHaveLength(0);
  });

  it('is gone once a Plan is tidied', async () => {
    const asked = ending(deliver('todos', { _tag: 'Accounts', keep: [] }));
    await vi.waitFor(() => expect(frames()).toHaveLength(1));
    answers({ _tag: 'TidyReady' });
    expect(frames()).toHaveLength(1);
    answers({ _tag: 'Tidied' });
    expect(await asked).toBe('done');
    expect(frames()).toHaveLength(0);
  });
});
