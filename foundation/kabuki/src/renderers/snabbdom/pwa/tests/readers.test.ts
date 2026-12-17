import { afterEach, describe, expect, it, vi } from 'vitest';
import { View, html } from '../../view/public.ts';
import type { Self } from '../../view/types.ts';
import {
  readDisplayMode,
  readInstall,
  isOnline,
  readPwa,
  readStoragePersistence,
} from '../public.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

const told = (read: (self: Self) => unknown): unknown =>
  JSON.parse(
    html(View.part((self) => JSON.stringify(read(self)))).replaceAll(
      '&quot;',
      '"',
    ),
  );

describe('on a server', () => {
  it('each reader gives what its page starts from', () => {
    expect(
      told((self) => ({
        install: readInstall(self).state._tag,
        online: isOnline(self),
        mode: readDisplayMode(self),
        persisted: readStoragePersistence(self).persisted,
      })),
    ).toEqual({
      install: 'Unsupported',
      online: true,
      mode: 'browser',
      persisted: null,
    });
  });

  it('readPwa reports the version written into the head', () => {
    vi.stubGlobal('document', {
      querySelector: (selector: string) =>
        selector.includes('build-id')
          ? { getAttribute: () => 'from-dom' }
          : null,
    });
    expect(told((self) => readPwa(self).version)).toEqual({
      buildId: 'from-dom',
      builtAt: null,
      commit: null,
    });
  });
});
