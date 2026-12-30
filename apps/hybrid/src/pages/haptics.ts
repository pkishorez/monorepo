import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Haptics, type HapticsSupport } from '@kestack/plugin-haptics';
import { SupportShown } from './shared/records/index.ts';

const Tap = Schema.Struct({
  at: Schema.Finite,
  strength: Schema.Finite,
  crispness: Schema.Finite,
});

const Name = Schema.Literals(['light', 'firm', 'success', 'warning', 'error']);

const Composed = Schema.Struct({
  strength: Schema.Finite,
  crispness: Schema.Finite,
  taps: Schema.Int,
});

const APART_MS = 90;

const WAVE = [
  { at: 0, strength: 0.6, crispness: 0.6 },
  { at: 110, strength: 0.4, crispness: 0.4 },
  { at: 230, strength: 0.25, crispness: 0.2 },
];

const shown = (support: HapticsSupport): SupportShown =>
  support._tag === 'Available'
    ? { level: 'ready', variant: 'Available', detail: 'Plays' }
    : { level: 'unavailable', variant: 'Unavailable', detail: support.reason };

export const hapticFor = ({
  strength,
  crispness,
  taps,
}: typeof Composed.Type) =>
  Array.from({ length: taps }, (_, index) => ({
    at: index * APART_MS,
    strength,
    crispness,
  }));

const play = Command.make('play', {
  args: Schema.Struct({
    haptic: Schema.Union([Name, Schema.Array(Tap)]),
  }),
  run: ({ haptic }) => Effect.flatMap(Haptics, ({ play }) => play(haptic)),
});

export const HapticsPage = Actor.define('Haptics', {
  requires: [Haptics],
  model: {
    support: Schema.NullOr(SupportShown),
    composed: Composed,
  },
  message: {
    Read: { support: SupportShown },
    Pressed: Schema.Struct({ name: Name }).annotate({
      title: 'Play a haptic',
      description: 'Play one of the five haptics.',
    }),
    Changed: Schema.Struct({ composed: Composed }).annotate({
      title: 'Change your haptic',
      description: 'Set the strength, crispness and taps of a haptic.',
    }),
    Tried: Schema.Struct({}).annotate({
      title: 'Play your haptic',
      description: 'Play the haptic as it is set now.',
    }),
    Touched: Schema.Struct({}).annotate({
      title: 'Touch the grid',
      description: 'Send a wave out from a touch, felt as three fading taps.',
    }),
    Crossed: Schema.Struct({}).annotate({
      title: 'Drag across the grid',
      description: 'Cross to another dot of the grid, felt as a light tap.',
    }),
  },
});

export const HapticsLive = HapticsPage.build({
  init: () => ({
    model: {
      support: null,
      composed: { strength: 0.4, crispness: 0.7, taps: 1 },
    },
  }),
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(Haptics, ({ support }) =>
          self.send({ _tag: 'Read', support: shown(support) }),
        ),
    },
  },
  on: {
    Read: ({ support }) => ({ model: { support } }),
    Pressed: ({ name }) => ({ command: play({ haptic: name }) }),
    Changed: ({ composed }) => ({ model: { composed } }),
    Tried: (_, { model }) => ({
      command: play({ haptic: hapticFor(model.composed) }),
    }),
    Touched: () => ({ command: play({ haptic: WAVE }) }),
    Crossed: () => ({ command: play({ haptic: 'light' }) }),
  },
});
