import { Context, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';

const State = Schema.Struct({ online: Schema.Boolean });

export class Network extends Context.Service<
  Network,
  { readonly online: Effect.Effect<boolean> }
>()('CliPlatform/fake/Network') {}

const goes = (online: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.set(state, { online }),
  );

export const network = Fake.make({
  name: 'network',
  state: State,
  initial: { online: true },
  controls: {
    GoOffline: goes(false, 'Takes the internet away from everything here.'),
    ComeBack: goes(true, 'Gives the internet back.'),
  },
  layer: (state) =>
    Layer.succeed(Network)({
      online: Effect.map(SubscriptionRef.get(state), ({ online }) => online),
    }),
});
