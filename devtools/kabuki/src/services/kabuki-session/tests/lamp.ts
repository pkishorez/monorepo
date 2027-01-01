import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Actor } from '@kestack/kabuki';
import { Fake, FakeWorld, Flow } from '@kestack/kabuki/fake';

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
  to: dark,
});

const plugged = Flow.opens('The lamp is plugged in', { at: dark });

const pluggedWhileLit = Flow.opens('The lamp is plugged in while lit', {
  at: bright,
  do: [lights.do.Switched({ on: true })],
  gives: [LIT_NOW],
});

export const lampFlows = {
  power: Flow.group('Power', {
    'on-and-off': Flow.make('On, then off', [plugged, goesOn, goesOff]),
    lit: Flow.make('Is lit from the start', [pluggedWhileLit]),
    'stays-on': Flow.make('Stays on', [plugged, goesOn, staysOn]),
  }),
  lamp: Flow.states('The lamp', Lamp, {
    at: plugged,
    states: [
      { name: 'Dark' },
      { name: 'Lit', model: { on: true } },
      { name: 'Dimmed', model: { on: true, dimmed: true } },
    ],
  }),
};

export const lampWorld = () => FakeWorld.make([lights], { flows: lampFlows });
