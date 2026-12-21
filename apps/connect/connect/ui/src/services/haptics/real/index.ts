import { Effect, Layer } from 'effect';
import { Haptics as Device } from '@kestack/plugin-haptics';
import type { HapticsReason } from '@kestack/plugin-haptics';
import { Haptics, HapticsUnavailable } from '../contract/index.ts';

const WHY: Record<HapticsReason, string> = {
  AppLacksPlugin: 'This app has no haptics plugin',
  IphoneBrowser: 'A browser on an iPhone cannot play haptics',
  NothingToFeel: 'This device has nothing to feel a haptic with',
  BrowserCannotVibrate: 'This browser cannot vibrate',
};

export const deviceHapticsLayer = Layer.effect(Haptics)(
  Effect.map(Device, (device) => ({
    play: (pattern) =>
      device._tag === 'Available'
        ? device.play(pattern)
        : Effect.fail(new HapticsUnavailable({ message: WHY[device.reason] })),
  })),
).pipe(Layer.provide(Device.layer));
