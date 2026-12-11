import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import type { HapticsPlugin } from '../../plugin/index.ts';
import { supportOf } from '../service.ts';

const fake = () => {
  const calls: Array<[string, unknown]> = [];
  const record =
    (name: string) =>
    (options?: unknown): Promise<void> => {
      calls.push([name, options]);
      return Promise.resolve();
    };
  const plugin: HapticsPlugin = {
    impact: record('impact'),
    notification: record('notification'),
    vibrate: record('vibrate'),
    selectionStart: record('selectionStart'),
    selectionChanged: record('selectionChanged'),
    selectionEnd: record('selectionEnd'),
  };
  return { plugin, calls };
};

describe('Haptics support', () => {
  it('is the device’s own feedback in an app with the plugin', async () => {
    const { plugin, calls } = fake();
    const support = supportOf(plugin, {
      on: { shell: 'ios', os: 'ios' },
      native: true,
      vibrates: false,
    });
    if (support._tag !== 'Feedback') throw new Error(support._tag);
    expect(support.via).toBe('TapticEngine');
    await Effect.runPromise(support.impact('heavy'));
    await Effect.runPromise(support.notification('error'));
    await Effect.runPromise(support.selection);
    expect(calls).toEqual([
      ['impact', { style: 'HEAVY' }],
      ['notification', { type: 'ERROR' }],
      ['selectionStart', undefined],
      ['selectionChanged', undefined],
      ['selectionEnd', undefined],
    ]);
    expect(
      supportOf(plugin, {
        on: { shell: 'android', os: 'android' },
        native: true,
        vibrates: true,
      }),
    ).toMatchObject({ _tag: 'Feedback', via: 'Vibrator' });
  });

  it('is only a buzz in a browser that vibrates', async () => {
    const { plugin, calls } = fake();
    const support = supportOf(plugin, {
      on: { shell: 'web', os: 'android' },
      native: false,
      vibrates: true,
    });
    if (support._tag !== 'VibrateOnly') throw new Error(support._tag);
    await Effect.runPromise(support.vibrate(30));
    expect(calls).toEqual([['vibrate', { duration: 30 }]]);
  });

  it('says why there is none', () => {
    const { plugin } = fake();
    const reason = (shell: 'web' | 'desktop' | 'ios', os: 'ios' | 'macos') =>
      supportOf(plugin, { on: { shell, os }, native: false, vibrates: false });
    expect(reason('web', 'ios')).toMatchObject({
      _tag: 'Unavailable',
      reason: 'BrowserLacksVibration',
    });
    expect(
      supportOf(plugin, {
        on: { shell: 'web', os: 'macos' },
        native: false,
        vibrates: true,
      }),
    ).toMatchObject({ reason: 'BrowserLacksVibration' });
    expect(reason('desktop', 'macos')).toMatchObject({
      reason: 'DesktopHasNoHaptics',
    });
    expect(reason('ios', 'ios')).toMatchObject({ reason: 'AppLacksPlugin' });
  });

  it('drops a refusal: a tap that does not play is nothing to act on', async () => {
    const { plugin } = fake();
    const support = supportOf(
      { ...plugin, impact: () => Promise.reject(new Error('no engine')) },
      { on: { shell: 'ios', os: 'ios' }, native: true, vibrates: false },
    );
    if (support._tag !== 'Feedback') throw new Error(support._tag);
    await expect(Effect.runPromise(support.impact('light'))).resolves.toBe(
      undefined,
    );
  });
});

describe('HapticsWeb', () => {
  it('buzzes a pattern for each kind of feedback', async () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate });
    const { HapticsWeb } = await import('../../web/page/index.ts');
    const web = new HapticsWeb();
    await web.impact({ style: 'MEDIUM' });
    await web.notification({ type: 'SUCCESS' });
    expect(vibrate).toHaveBeenNthCalledWith(1, 20);
    expect(vibrate).toHaveBeenNthCalledWith(2, [15, 60, 25]);
    vi.unstubAllGlobals();
  });
});
