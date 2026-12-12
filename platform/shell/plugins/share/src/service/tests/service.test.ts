import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import type { SharePlugin } from '../../contract/index.ts';
import { pasted, supportOf } from '../service.ts';

const plugin = (share: SharePlugin['share']): SharePlugin => ({
  canShare: async () => ({ value: true }),
  share,
});

describe('Share support', () => {
  it('is the system sheet in each shell that has one, named for it', () => {
    const ok = plugin(async () => ({}));
    const sheet = (
      shell: 'ios' | 'android' | 'desktop',
      os: 'ios' | 'android' | 'macos',
    ) =>
      supportOf(ok, {
        on: { shell, os },
        native: true,
        webShare: false,
        copy: async () => undefined,
      });
    expect(sheet('ios', 'ios')).toMatchObject({
      _tag: 'ShareSheet',
      via: 'iOS',
    });
    expect(sheet('android', 'android')).toMatchObject({ via: 'Android' });
    expect(sheet('desktop', 'macos')).toMatchObject({ via: 'macOS' });
  });

  it('shares through Web Share in a browser, and fails Cancelled when the sheet is closed', async () => {
    const support = supportOf(
      plugin(() =>
        Promise.reject(
          Object.assign(new Error('Share canceled'), { name: 'AbortError' }),
        ),
      ),
      {
        on: { shell: 'web', os: 'android' },
        native: false,
        webShare: true,
        copy: async () => undefined,
      },
    );
    if (support._tag !== 'ShareSheet') throw new Error(support._tag);
    expect(support.via).toBe('WebShare');
    const error = await Effect.runPromise(
      Effect.flip(support.share({ url: 'https://x.app' })),
    );
    expect(error).toMatchObject({ _tag: 'ShareError', reason: 'Cancelled' });
  });

  it('copies where there is no sheet: the link, else the words', async () => {
    const copy = vi.fn(async () => undefined);
    const support = supportOf(
      plugin(async () => ({})),
      {
        on: { shell: 'desktop', os: 'linux' },
        native: false,
        webShare: false,
        copy,
      },
    );
    if (support._tag !== 'CopyOnly') throw new Error(support._tag);
    await Effect.runPromise(support.copy({ title: 'T', url: 'https://x.app' }));
    expect(copy).toHaveBeenCalledWith('https://x.app');
    expect(pasted({ title: 'T', text: 'words' })).toBe('T\nwords');
  });
});
