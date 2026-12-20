import type { Platform } from '@kestack/web-platform/plugins';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { HapticsPlugin, Tap } from '../../contract/index.ts';
import { PATTERNS, TABLE } from '../patterns.ts';
import { playOn, playerAt, type Player } from '../service.ts';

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

const playAll = async (player: Player) => {
  for (const pattern of PATTERNS)
    await Effect.runPromise(playOn(player)(pattern));
};

describe('Haptics', () => {
  it('hands each whole pattern to the app in one call, timed natively', async () => {
    const { plugin, played } = fake();
    await playAll({ _tag: 'Native', plugin });
    expect(played).toEqual(PATTERNS.map((pattern) => TABLE[pattern]));
  });

  it('keeps an outcome’s taps close: under 70ms apart', () => {
    for (const pattern of ['success', 'error'] as const) {
      const taps = TABLE[pattern];
      for (const [index, each] of taps.entries())
        if (index > 0) expect(each.at - taps[index - 1]!.at).toBeLessThan(70);
    }
  });

  it('plays each pattern as buzzes and pauses in a browser', async () => {
    const buzzes: Array<number[]> = [];
    await playAll({ _tag: 'Vibrate', vibrate: (ms) => buzzes.push(ms) });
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
    await expect(
      Effect.runPromise(playOn({ _tag: 'Native', plugin: refusing })('heavy')),
    ).resolves.toBeUndefined();
  });

  it('plays natively in the apps, buzzes in Android browsers, and nothing elsewhere', () => {
    const { plugin } = fake();
    const vibrate = () => undefined;
    const at = (on: Platform, native = false) =>
      playerAt({ on, native, vibrate }, () => plugin)._tag;
    expect(at({ _tag: 'IosApp' }, true)).toBe('Native');
    expect(at({ _tag: 'AndroidApp' }, true)).toBe('Native');
    expect(at({ _tag: 'IosApp' })).toBe('None');
    expect(at({ _tag: 'Browser', device: 'android' })).toBe('Vibrate');
    expect(at({ _tag: 'Pwa', device: 'android' })).toBe('Vibrate');
    expect(at({ _tag: 'Browser', device: 'iphone' })).toBe('None');
    expect(at({ _tag: 'Browser', device: 'mac' })).toBe('None');
    expect(at({ _tag: 'DesktopApp', os: 'macos' }, true)).toBe('None');
  });
});
