import { Effect } from 'effect';
import { Haptics, MOMENT_PATTERNS } from '@kestack/plugin-haptics';
import type { Moment } from '@kestack/web-platform/ui/foundations';
import type { Settings } from './feel.ts';
import { playSound } from './sounds.ts';

export const playMoment = (moment: Moment, settings: Settings) =>
  Effect.gen(function* () {
    const haptics = yield* Haptics;
    if (settings.haptics && haptics._tag === 'Available')
      yield* Effect.forkChild(haptics.play(MOMENT_PATTERNS[moment]));
    if (settings.sounds)
      yield* Effect.forkChild(
        Effect.ignore(Effect.tryPromise(() => playSound(moment))),
      );
  });
