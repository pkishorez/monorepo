import type { Platform } from '@kestack/web-platform/plugins';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { HapticsPlugin } from '../../contract/index.ts';
import { PATTERNS } from '../patterns.ts';
import { playOn, playerAt, type Player } from '../service.ts';

const fake = () => {
  const calls: Array<[string, unknown]> = [];
  const plugin: HapticsPlugin = {
    impact: (options) => {
      calls.push(['impact', options]);
      return Promise.resolve();
    },
  };
  return { plugin, calls };
};

const playAll = async (player: Player) => {
  for (const pattern of PATTERNS)
    await Effect.runPromise(playOn(player)(pattern));
};

describe('Haptics', () => {
  it('plays each pattern as taps of the system’s own feedback in the apps', async () => {
    const { plugin, calls } = fake();
    await playAll({ _tag: 'Native', plugin });
    const tap = (style: string) => ['impact', { style }];
    expect(calls).toEqual([
      tap('LIGHT'),
      tap('MEDIUM'),
      tap('HEAVY'),
      tap('LIGHT'),
      tap('MEDIUM'),
      tap('HEAVY'),
      tap('HEAVY'),
      tap('HEAVY'),
    ]);
  });

  it('spaces the taps of an outcome 70ms apart', async () => {
    const times: number[] = [];
    const plugin: HapticsPlugin = {
      impact: () => {
        times.push(performance.now());
        return Promise.resolve();
      },
    };
    await Effect.runPromise(playOn({ _tag: 'Native', plugin })('error'));
    const gaps = times.slice(1).map((time, index) => time - times[index]!);
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(65);
    for (const gap of gaps) expect(gap).toBeLessThan(120);
  });

  it('plays each pattern as buzzes of set lengths in a browser', async () => {
    const buzzes: Array<number[]> = [];
    await playAll({ _tag: 'Vibrate', vibrate: (ms) => buzzes.push(ms) });
    expect(buzzes).toEqual([
      [10],
      [20],
      [40],
      [10, 60, 20],
      [40, 30, 40, 30, 40],
    ]);
  });

  it('drops a call the device refuses', async () => {
    const refusing: HapticsPlugin = {
      impact: () => Promise.reject(new Error('off')),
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
