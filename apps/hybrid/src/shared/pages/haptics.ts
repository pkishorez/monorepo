import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { Haptics, type HapticsSupport } from '@kestack/capability-haptics';
import { about } from './metadata/index.ts';
import { SupportShown } from './records/index.ts';

/*
 * Haptics: what touch feedback this device has, and a button for each kind
 * to feel it. In a browser that only vibrates, every button is a buzz of
 * its own length.
 */

export const FEELS = [
  'light',
  'medium',
  'heavy',
  'success',
  'warning',
  'error',
  'selection',
] as const;
const Feel = Schema.Literals(FEELS);
type Feel = typeof Feel.Type;

const BUZZ: Record<Feel, number> = {
  light: 10,
  medium: 20,
  heavy: 40,
  success: 30,
  warning: 60,
  error: 90,
  selection: 5,
};

const shown = (support: HapticsSupport): SupportShown =>
  support._tag === 'Feedback'
    ? { level: 'ready', variant: support._tag, detail: support.via }
    : support._tag === 'VibrateOnly'
      ? { level: 'limited', variant: support._tag, detail: 'Vibration API' }
      : { level: 'unavailable', variant: support._tag, detail: support.reason };

const play = Command.make('play', {
  args: Schema.Struct({ feel: Feel }),
  run: ({ feel }) =>
    Effect.gen(function* () {
      const support = yield* (yield* Haptics).support;
      if (support._tag === 'Feedback')
        yield* feel === 'selection'
          ? support.selection
          : feel === 'success' || feel === 'warning' || feel === 'error'
            ? support.notification(feel)
            : support.impact(feel);
      else if (support._tag === 'VibrateOnly')
        yield* support.vibrate(BUZZ[feel]);
      return { _tag: 'Played' as const, feel };
    }),
});

export const HapticsPage = Page.define({
  path: '/haptics',
  requires: [Haptics],
  metadata: about(
    '/haptics',
    'Haptics',
    'Touch feedback you feel: taps, outcomes and ticks, from the Taptic Engine, the vibrator, or a browser’s buzz.',
  ),
  model: {
    support: Schema.NullOr(SupportShown),
    played: Schema.NullOr(Feel),
    count: Schema.Number,
  },
  message: {
    Read: { support: SupportShown },
    Pressed: Schema.Struct({ feel: Feel }).annotate({
      description: 'Play one kind of touch feedback',
    }),
    Played: { feel: Feel },
  },
});

export const HapticsLive = HapticsPage.build({
  init: () => ({ model: { support: null, played: null, count: 0 } }),
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(
          Effect.flatMap(Haptics, (haptics) => haptics.support),
          (support) => self.send({ _tag: 'Read', support: shown(support) }),
        ),
    },
  },
  on: {
    Read: ({ support }) => ({ model: { support } }),
    Pressed: ({ feel }) => ({ command: play({ feel }) }),
    Played: ({ feel }, { model }) => ({
      model: { played: feel, count: model.count + 1 },
    }),
  },
});
