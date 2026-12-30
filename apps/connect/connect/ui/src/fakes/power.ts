import type { Effect } from 'effect';
import { Context, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';

export class Power extends Context.Service<
  Power,
  {
    readonly whileOn: <E, R>(
      program: Effect.Effect<unknown, E, R>,
    ) => Effect.Effect<void, E, R>;
  }
>()('ConnectUi/fake/Power') {}

const State = Schema.Struct({ isOn: Schema.Boolean });

const turn = (isOn: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.set(state, { isOn }),
  );

export const power = (initial: typeof State.Type) =>
  Fake.make({
    name: 'power',
    state: State,
    initial,
    controls: {
      TurnOn: turn(true, 'Turns the Computer on, and it runs Connect.'),
      TurnOff: turn(false, 'Turns the Computer off, with all it runs.'),
    },
    layer: (state) =>
      Layer.succeed(Power)({
        whileOn: (program) =>
          Stream.runDrain(
            Stream.switchMap(
              Stream.changes(SubscriptionRef.changes(state)),
              ({ isOn }) => (isOn ? Stream.fromEffect(program) : Stream.empty),
            ),
          ),
      }),
  });
