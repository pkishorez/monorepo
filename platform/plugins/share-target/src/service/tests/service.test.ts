import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Received, ShareTargetPlugin } from '../../contract/index.ts';
import { linkIn, supportOf } from '../service.ts';

const fake = (waiting: Array<Received>) => {
  const taken: Array<string> = [];
  let listener: ((share: Received) => void) | null = null;
  const plugin: ShareTargetPlugin = {
    waiting: async () => ({ shares: waiting }),
    taken: async ({ id }) => {
      taken.push(id);
    },
    addListener: async (_, heard) => {
      listener = heard;
      return {
        remove: async () => {
          listener = null;
        },
      };
    },
  };
  return { plugin, taken, share: (share: Received) => listener?.(share) };
};

describe('ShareTarget support', () => {
  it('finds the link in what another app shared', () => {
    expect(linkIn('https://example.com/a?b=1')).toBe(
      'https://example.com/a?b=1',
    );
    expect(linkIn('Look at this: https://example.com/post.')).toBe(
      'https://example.com/post',
    );
    expect(linkIn('(see https://example.com/x)')).toBe('https://example.com/x');
    expect(linkIn('no link here')).toBeNull();
    expect(linkIn('ftp://example.com')).toBeNull();
  });

  it('gives the links waiting in an app, oldest first, and forgets a share with no link', async () => {
    const { plugin, taken } = fake([
      { id: 'a', text: 'https://one.test/', at: 1 },
      { id: 'b', text: 'just words', at: 2 },
      { id: 'c', text: 'Two https://two.test/x', at: 3 },
    ]);
    const support = supportOf(plugin, {
      on: { shell: 'ios', os: 'ios' },
      native: true,
    });
    if (support._tag !== 'Receives') throw new Error(support._tag);
    expect(support.via).toBe('ShareExtension');
    expect(await Effect.runPromise(support.waiting)).toEqual([
      { id: 'a', url: 'https://one.test/', at: 1 },
      { id: 'c', url: 'https://two.test/x', at: 3 },
    ]);
    expect(taken).toEqual(['b']);
    await Effect.runPromise(support.taken('a'));
    expect(taken).toEqual(['b', 'a']);
  });

  it('gives each link as it is shared while the app runs, on Android through the SEND intent', async () => {
    const { plugin, share } = fake([]);
    const support = supportOf(plugin, {
      on: { shell: 'android', os: 'android' },
      native: true,
    });
    if (support._tag !== 'Receives') throw new Error(support._tag);
    expect(support.via).toBe('SendIntent');
    const first = Effect.runPromise(
      support.received.pipe(Stream.take(1), Stream.runCollect),
    );
    await new Promise((done) => setTimeout(done, 0));
    share({ id: 'z', text: 'https://shared.test/', at: 9 });
    expect([...(await first)]).toEqual([
      { id: 'z', url: 'https://shared.test/', at: 9 },
    ]);
  });

  it('is unavailable, with why, in a browser, the desktop app, or an app built without it', () => {
    const { plugin } = fake([]);
    expect(
      supportOf(plugin, { on: { shell: 'web', os: 'ios' }, native: false }),
    ).toMatchObject({ _tag: 'Unavailable', reason: 'Browser' });
    expect(
      supportOf(plugin, {
        on: { shell: 'desktop', os: 'macos' },
        native: false,
      }),
    ).toMatchObject({ _tag: 'Unavailable', reason: 'DesktopApp' });
    expect(
      supportOf(plugin, { on: { shell: 'ios', os: 'ios' }, native: false }),
    ).toMatchObject({ _tag: 'Unavailable', reason: 'AppLacksPlugin' });
  });
});
