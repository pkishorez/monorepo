import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Haptics, PATTERNS } from '@kestack/plugin-haptics';
import { SupportShown } from './shared/records/index.ts';

const Pattern = Schema.Literals(PATTERNS);

const shown = (available: boolean): SupportShown =>
  available
    ? { level: 'ready', variant: 'Available', detail: 'Plays' }
    : { level: 'unavailable', variant: 'None', detail: 'NothingToFeel' };

const play = Command.make('play', {
  args: Schema.Struct({ pattern: Pattern }),
  run: ({ pattern }) =>
    Effect.gen(function* () {
      yield* (yield* Haptics).play(pattern);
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
        Effect.flatMap(Haptics, ({ available }) =>
          self.send({ _tag: 'Read', support: shown(available) }),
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
