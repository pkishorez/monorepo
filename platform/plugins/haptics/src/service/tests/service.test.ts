import type { Platform } from '@kestack/web-platform/plugins';
import { Effect, Option } from 'effect';
import { describe, expect, it } from 'vitest';
import type { HapticsPlugin, Tap } from '../../contract/index.ts';
import { PATTERNS, TABLE } from '../patterns.ts';
import { hapticsAt, type HapticsService } from '../service.ts';

const fake = () => {
  const played: Array<ReadonlyArray<Tap>> = [];
  const plugin: HapticsPlugin = {
    play: ({ taps }) => {
      played.push(taps);
      return Promise.resolve();
    },
  };
  return { plugin, played };
};

const playAll = async (haptics: HapticsService) => {
  if (haptics._tag !== 'Available') throw new Error(haptics.reason);
  for (const pattern of PATTERNS)
    await Effect.runPromise(haptics.play(pattern));
};

describe('Haptics', () => {
  it('hands each whole pattern to the app in one call, timed natively', async () => {
    const { plugin, played } = fake();
    await playAll(
      hapticsAt({
        on: { _tag: 'IosApp' },
        native: Option.some(plugin),
        vibrate: null,
      }),
    );
    expect(played).toEqual(PATTERNS.map((pattern) => TABLE[pattern]));
  });

  it('keeps an outcome’s taps close: under 70ms apart', () => {
    for (const pattern of ['success', 'error'] as const) {
      const taps = TABLE[pattern];
      for (const [index, each] of taps.entries())
        if (index > 0) expect(each.at - taps[index - 1]!.at).toBeLessThan(70);
    }
  });

  it('plays each pattern as buzzes and pauses in an Android browser', async () => {
    const buzzes: Array<number[]> = [];
    await playAll(
      hapticsAt({
        on: { _tag: 'Browser', device: 'android' },
        native: Option.none(),
        vibrate: (ms) => buzzes.push(ms),
      }),
    );
    expect(buzzes).toEqual([
      [18],
      [23],
      [30],
      [20, 40, 30],
      [30, 25, 25, 30, 30],
    ]);
  });

  it('drops a call the device refuses', async () => {
    const refusing: HapticsPlugin = {
      play: () => Promise.reject(new Error('off')),
    };
    const haptics = hapticsAt({
      on: { _tag: 'AndroidApp' },
      native: Option.some(refusing),
      vibrate: null,
    });
    if (haptics._tag !== 'Available') throw new Error(haptics.reason);
    await expect(
      Effect.runPromise(haptics.play('heavy')),
    ).resolves.toBeUndefined();
  });

  it('is available in the apps and Android browsers, and says why not elsewhere', () => {
    const { plugin } = fake();
    const vibrate = () => undefined;
    const at = (on: Platform, native = false) =>
      hapticsAt({
        on,
        native: native ? Option.some(plugin) : Option.none(),
        vibrate,
      });
    expect(at({ _tag: 'IosApp' }, true)._tag).toBe('Available');
    expect(at({ _tag: 'AndroidApp' }, true)._tag).toBe('Available');
    expect(at({ _tag: 'Browser', device: 'android' })._tag).toBe('Available');
    expect(at({ _tag: 'Pwa', device: 'android' })._tag).toBe('Available');
    expect(at({ _tag: 'IosApp' })).toEqual({
      _tag: 'Unavailable',
      reason: 'AppLacksPlugin',
    });
    expect(at({ _tag: 'Browser', device: 'iphone' })._tag).toBe('Unavailable');
    expect(at({ _tag: 'Browser', device: 'mac' })._tag).toBe('Unavailable');
    expect(at({ _tag: 'DesktopApp', os: 'macos' }, true)._tag).toBe(
      'Unavailable',
    );
    expect(
      hapticsAt({
        on: { _tag: 'Browser', device: 'android' },
        native: Option.none(),
        vibrate: null,
      }),
    ).toEqual({ _tag: 'Unavailable', reason: 'BrowserCannotVibrate' });
  });
});
