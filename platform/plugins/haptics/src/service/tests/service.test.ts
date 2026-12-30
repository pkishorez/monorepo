import type { Platform } from '@kestack/web-platform/plugins';
import { feedback } from '@kestack/web-platform/ui/foundations';
import { Effect, Option } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import type { HapticsPlugin, NativeTap } from '../../contract/index.ts';
import {
  makeHaptics,
  type HapticsOptions,
  type HapticsService,
} from '../service.ts';

const fakePlugin = () => {
  const played: Array<ReadonlyArray<NativeTap>> = [];
  const plugin: HapticsPlugin = {
    play: ({ taps }) => {
      played.push(taps);
      return Promise.resolve();
    },
  };
  return { plugin, played };
};

const onIphone = async (
  use: (haptics: HapticsService) => Effect.Effect<void, never, Scope.Scope>,
  options: HapticsOptions = {},
) => {
  const { plugin, played } = fakePlugin();
  await Effect.runPromise(
    Effect.scoped(
      Effect.flatMap(
        makeHaptics(
          {
            on: { _tag: 'IosApp' },
            native: Option.some(plugin),
            vibrate: null,
          },
          options,
        ),
        use,
      ),
    ),
  );
  return played;
};

const strengths = (played: ReadonlyArray<ReadonlyArray<NativeTap>>) =>
  played.map((taps) => taps.map(({ intensity }) => intensity));

describe('Haptics', () => {
  it('hands a whole haptic to the app in one call, none weaker than can be felt', async () => {
    const played = await onIphone(({ play }) =>
      play([
        { at: 0, strength: 0.1, crispness: 0.7 },
        { at: 80, strength: 3, crispness: -1 },
      ]),
    );
    expect(played).toEqual([
      [
        { at: 0, intensity: 0.25, sharpness: 0.7 },
        { at: 80, intensity: 1, sharpness: 0 },
      ],
    ]);
  });

  it('plays a name as the app’s own haptic, and nothing for an empty one', async () => {
    const played = await onIphone(
      ({ play }) => Effect.andThen(play('firm'), play('light')),
      { firm: [{ at: 0, strength: 0.6, crispness: 1 }], light: [] },
    );
    expect(strengths(played)).toEqual([[0.6]]);
  });

  it('plays what the components ask for, for as long as the app runs', async () => {
    const played = await onIphone(() =>
      Effect.andThen(
        Effect.sync(() => feedback('done')),
        Effect.yieldNow,
      ),
    );
    feedback('fail');
    await Effect.runPromise(Effect.yieldNow);
    expect(strengths(played)).toEqual([[0.25, 0.5]]);
  });

  it('is silent in the whole app while it is off', async () => {
    let isOn = false;
    const played = await onIphone(
      ({ play }) =>
        Effect.gen(function* () {
          feedback('fail');
          yield* play('success');
          isOn = true;
          yield* play('light');
        }),
      { isOn: Effect.sync(() => isOn) },
    );
    expect(strengths(played)).toEqual([[0.25]]);
  });

  it('plays a stronger tap as a longer buzz in an Android browser', async () => {
    const buzzes: Array<number[]> = [];
    await Effect.runPromise(
      Effect.scoped(
        Effect.flatMap(
          makeHaptics({
            on: { _tag: 'Browser', device: 'android' },
            native: Option.none(),
            vibrate: (ms) => buzzes.push(ms),
          }),
          ({ play }) => Effect.andThen(play('light'), play('success')),
        ),
      ),
    );
    expect(buzzes).toEqual([[14], [14, 76, 24]]);
  });

  it('says why nothing can be felt, and playing there does nothing', async () => {
    const { plugin, played } = fakePlugin();
    const refusing: HapticsPlugin = {
      play: () => Promise.reject(new Error('off')),
    };
    const at = (
      on: Platform,
      native: HapticsPlugin | null,
      vibrate: (() => void) | null = () => undefined,
    ) =>
      Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            makeHaptics({
              on,
              native: Option.fromNullishOr(native),
              vibrate,
            }),
            ({ play, support }) =>
              Effect.as(
                play('error'),
                support._tag === 'Available' ? support._tag : support.reason,
              ),
          ),
        ),
      );
    expect({
      refusing: await at({ _tag: 'IosApp' }, refusing),
      oldApp: await at({ _tag: 'IosApp' }, null),
      androidPwa: await at({ _tag: 'Pwa', device: 'android' }, null),
      mute: await at({ _tag: 'Browser', device: 'android' }, null, null),
      iphone: await at({ _tag: 'Browser', device: 'iphone' }, null),
      mac: await at({ _tag: 'Browser', device: 'mac' }, null),
      desktop: await at({ _tag: 'DesktopApp', os: 'macos' }, plugin),
    }).toEqual({
      refusing: 'Available',
      oldApp: 'AppLacksPlugin',
      androidPwa: 'Available',
      mute: 'BrowserCannotVibrate',
      iphone: 'IphoneBrowser',
      mac: 'NothingToFeel',
      desktop: 'NothingToFeel',
    });
    expect(played).toEqual([]);
  });
});
