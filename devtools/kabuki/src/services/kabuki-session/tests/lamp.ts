import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  Fake,
  FakeWorld,
  Flow,
  Locator,
  Move,
  Scene,
  Step,
} from '@kestack/kabuki/fake';

export class Lights extends Context.Service<
  Lights,
  { readonly changes: Stream.Stream<boolean> }
>()('Test/service/Lights') {}

const Lit = Schema.Struct({ on: Schema.Boolean });

export const lights = Fake.make({
  name: 'lights',
  state: Lit,
  initial: { on: false },
  controls: {
    Switched: Fake.control(
      Lit,
      Schema.Struct({ on: Schema.Boolean }),
      ({ on }, state) => SubscriptionRef.set(state, { on }),
    ),
  },
  layer: (state) =>
    Layer.succeed(Lights)({
      changes: SubscriptionRef.changes(state).pipe(Stream.map(({ on }) => on)),
    }),
});

export const Lamp = Actor.define('Lamp', {
  requires: [Lights],
  model: { on: Schema.Boolean, dimmed: Schema.Boolean },
  message: {
    Seen: { on: Schema.Boolean },
    Dimmed: Schema.Struct({}).annotate({ description: 'Dims the lamp' }),
  },
}).build({
  init: () => ({ model: { on: false, dimmed: false } }),
  workers: {
    follow: {
      run: (self) =>
        Effect.gen(function* () {
          const { changes } = yield* Lights;
          yield* Stream.runForEach(changes, (on) =>
            self.send({ _tag: 'Seen', on }),
          );
        }),
    },
  },
  on: {
    Seen: ({ on }) => ({ model: { on } }),
    Dimmed: () => ({ model: { dimmed: true } }),
  },
});

const lamp = Scene.for(Lamp);

export const lampScenes = [
  lamp.opens('The lamp is plugged in', {
    expect: (one) => !one.model.on,
    next: [
      lamp('is switched on', {
        steps: [Step.control('lights', 'Switched', { on: true })],
        expect: (one) => one.model.on,
        next: [
          lamp('is dimmed', {
            steps: [lamp.send({ _tag: 'Dimmed' })],
            expect: (one) => one.model.dimmed,
          }),
        ],
      }),
      lamp('is broken', { steps: [Step.control('lights', 'Broke', {})] }),
    ],
  }),
  lamp.opens('The lamp is plugged in while lit', {
    steps: [Step.control('lights', 'Switched', { on: true })],
    expect: (one) => one.model.on,
  }),
];

export const lampMoves = [
  Move.for(Lamp, ({ model }) => [
    !model.on &&
      Move.make(
        'The lights go on',
        [Step.gap(1), Step.control('lights', 'Switched', { on: true })],
        { about: 'The power is back' },
      ),
    model.on &&
      Move.make('Dim it', [
        Step.click(Locator.role('button', { name: 'Dim' })),
      ]),
  ]),
];

const LIT_NOW = 'light';

const dark = Flow.place(Lamp, 'dark', ({ model }) => !model.on);
const bright = Flow.place(Lamp, 'bright', ({ model }) => model.on);

const goesOn = dark.step('The lights go on', {
  do: [lights.do.Switched({ on: true })],
  to: bright,
  gives: [LIT_NOW],
});

const goesOff = bright.step('The lights go off', {
  do: [lights.do.Switched({ on: false })],
  to: dark,
  ends: [LIT_NOW],
});

const staysOn = bright.step('The lights stay on', {
  do: [],
  check: () => false,
});

const plugged = Flow.opens('The lamp is plugged in', { at: dark });

export const lampFlows = {
  power: Flow.group('Power', 'The power comes and goes.', {
    'on-and-off': Flow.make('On, then off', plugged.next(goesOn).next(goesOff)),
    'stays-on': Flow.make('Stays on', plugged.next(goesOn).next(staysOn)),
  }),
};

export const lampWorld = () =>
  FakeWorld.make([lights], {
    scenes: lampScenes,
    moves: lampMoves,
    flows: lampFlows,
  });

export const SWITCHED_ON = 'the-lamp-is-plugged-in/is-switched-on';
export const DIMMED = `${SWITCHED_ON}/is-dimmed`;
export const BROKEN = 'the-lamp-is-plugged-in/is-broken';
export const LIT = 'the-lamp-is-plugged-in-while-lit';

export const Room = Actor.define('Room', {}).build({
  children: { lamp: Actor.child(Lamp) },
});

const room = Scene.for(Room);

const alone = Scene.for(Lamp, { view: View.make(Lamp, () => null) });

export const roomWorld = () =>
  FakeWorld.make([lights], {
    scenes: [
      room.opens('The room opens', {
        next: [
          room.child('lamp', [
            alone.isolated('Plugged in alone', {
              expect: (one) => !one.model.on,
              next: [
                alone('is dimmed', {
                  steps: [alone.send({ _tag: 'Dimmed' })],
                  expect: (one) => one.model.dimmed,
                }),
              ],
            }),
          ]),
        ],
      }),
    ],
  });
