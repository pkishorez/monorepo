import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Actor } from '@kestack/kabuki';
import { Fake, FakeWorld, Story } from '@kestack/kabuki/fake';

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

const lamp = Story.for(Lamp);

export const lampStories = [
  lamp('The lamp is plugged in', {
    expect: (one) => !one.model.on,
    next: [
      lamp('is switched on', {
        steps: [Story.control('lights', 'Switched', { on: true })],
        expect: (one) => one.model.on,
        next: [
          lamp('is dimmed', {
            steps: [lamp.send({ _tag: 'Dimmed' })],
            expect: (one) => one.model.dimmed,
          }),
        ],
      }),
      lamp('is broken', { steps: [Story.control('lights', 'Broke', {})] }),
    ],
  }),
  lamp('The lamp is plugged in while lit', {
    steps: [Story.control('lights', 'Switched', { on: true })],
    expect: (one) => one.model.on,
  }),
];

export const lampWorld = () =>
  FakeWorld.make([lights], { stories: lampStories });

export const SWITCHED_ON = 'the-lamp-is-plugged-in/is-switched-on';
export const DIMMED = `${SWITCHED_ON}/is-dimmed`;
export const BROKEN = 'the-lamp-is-plugged-in/is-broken';
export const LIT = 'the-lamp-is-plugged-in-while-lit';
