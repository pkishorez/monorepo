import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import {
  Haptics,
  type HapticsService,
  PATTERNS,
} from '@kestack/plugin-haptics';
import { SupportShown } from './shared/records/index.ts';

const Pattern = Schema.Literals(PATTERNS);

const shown = (haptics: HapticsService): SupportShown =>
  haptics._tag === 'Available'
    ? { level: 'ready', variant: 'Available', detail: 'Plays' }
    : { level: 'unavailable', variant: 'Unavailable', detail: haptics.reason };

const play = Command.make('play', {
  args: Schema.Struct({ pattern: Pattern }),
  run: ({ pattern }) =>
    Effect.gen(function* () {
      const haptics = yield* Haptics;
      if (haptics._tag === 'Available') yield* haptics.play(pattern);
      return { _tag: 'Played' as const, pattern };
    }),
});

export const HapticsPage = Actor.define('Haptics', {
  requires: [Haptics],
  model: {
    support: Schema.NullOr(SupportShown),
    played: Schema.NullOr(Pattern),
    count: Schema.Number,
  },
  message: {
    Read: { support: SupportShown },
    Pressed: Schema.Struct({ pattern: Pattern }).annotate({
      description: 'Play one haptic pattern',
    }),
    Played: { pattern: Pattern },
  },
});

export const HapticsLive = HapticsPage.build({
  init: () => ({ model: { support: null, played: null, count: 0 } }),
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(Haptics, (haptics) =>
          self.send({ _tag: 'Read', support: shown(haptics) }),
        ),
    },
  },
  on: {
    Read: ({ support }) => ({ model: { support } }),
    Pressed: ({ pattern }) => ({ command: play({ pattern }) }),
    Played: ({ pattern }, { model }) => ({
      model: { played: pattern, count: model.count + 1 },
    }),
  },
});
