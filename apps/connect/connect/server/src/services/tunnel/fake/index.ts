import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Tunnel, TunnelFailed } from '../contract/index.ts';

const State = Schema.Struct({
  address: Schema.NullOr(Schema.String),
  opened: Schema.Finite,
  breaks: Schema.Boolean,
});

type State = typeof State.Type;

const breaking = (breaks: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, breaks })),
  );

const DROPPED = 'cloudflared stopped (1): the connection to Cloudflare broke';

export const tunnel = Fake.make({
  name: 'tunnel',
  state: State,
  initial: { address: null, opened: 0, breaks: false },
  controls: {
    Drop: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description:
          'Closes the tunnel that is open, as a lost connection would.',
      }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          now.address === null
            ? Effect.fail('No tunnel is open')
            : Effect.succeed({ ...now, address: null }),
        ),
    ),
    BreakOpening: breaking(
      true,
      'Makes every tunnel fail to open, from now on.',
    ),
    OpenWell: breaking(false, 'Lets tunnels open well again.'),
  },
  layer: (state) =>
    Layer.succeed(Tunnel)({
      open: Effect.gen(function* () {
        const now: State = yield* SubscriptionRef.get(state);
        if (now.breaks)
          return yield* new TunnelFailed({
            message: 'cloudflared could not reach Cloudflare',
          });
        const address = `https://fake-${now.opened + 1}.trycloudflare.com`;
        yield* Effect.acquireRelease(
          SubscriptionRef.update(state, (was) => ({
            ...was,
            address,
            opened: was.opened + 1,
          })),
          () =>
            SubscriptionRef.update(state, (was) =>
              was.address === address ? { ...was, address: null } : was,
            ),
        );
        return {
          address,
          closed: SubscriptionRef.changes(state).pipe(
            Stream.filter((was) => was.address !== address),
            Stream.runHead,
            Effect.as(DROPPED),
          ),
        };
      }),
    }),
});
