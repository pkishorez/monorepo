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
    notification: (options) => {
      calls.push(['notification', options]);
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
  it('plays each pattern as the system’s own feedback in the apps', async () => {
    const { plugin, calls } = fake();
    await playAll({ _tag: 'Native', plugin });
    expect(calls).toEqual([
      ['impact', { style: 'LIGHT' }],
      ['impact', { style: 'MEDIUM' }],
      ['impact', { style: 'HEAVY' }],
      ['notification', { type: 'SUCCESS' }],
      ['notification', { type: 'WARNING' }],
      ['notification', { type: 'ERROR' }],
    ]);
  });

  it('plays each pattern as buzzes of set lengths in a browser', async () => {
    const buzzes: Array<number[]> = [];
    await playAll({ _tag: 'Vibrate', vibrate: (ms) => buzzes.push(ms) });
    expect(buzzes).toEqual([
      [10],
      [20],
      [40],
      [15, 60, 25],
      [30, 120, 30],
      [40, 60, 40, 60, 40],
    ]);
  });

  it('drops a call the device refuses', async () => {
    const refusing: HapticsPlugin = {
      impact: () => Promise.reject(new Error('off')),
      notification: () => Promise.reject(new Error('off')),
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
