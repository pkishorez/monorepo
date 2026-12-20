import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Tunnel, TunnelFailed } from '../contract/index.ts';

const State = Schema.Struct({
  address: Schema.NullOr(Schema.String),
  opened: Schema.Finite,
  breaks: Schema.Boolean,
  held: Schema.Boolean,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

const DROPPED = 'cloudflared stopped (1): the connection to Cloudflare broke';

export const tunnel = Fake.make({
  name: 'tunnel',
  state: State,
  initial: { address: null, opened: 0, breaks: false, held: false },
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
    BreakOpening: change(
      { breaks: true },
      'Makes every tunnel fail to open, from now on.',
    ),
    OpenWell: change({ breaks: false }, 'Lets tunnels open well again.'),
    HoldAnswers: change(
      { held: true },
      'Keeps every tunnel opening, until it lets them go.',
    ),
    LetAnswersGo: change(
      { held: false },
      'Finishes opening the tunnels held, and opens at once again.',
    ),
  },
  layer: (state) =>
    Layer.succeed(Tunnel)({
      open: Effect.gen(function* () {
        const now: State = yield* Fake.until(state, ({ held }) => !held);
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
          closed: Fake.until(state, (was) => was.address !== address).pipe(
            Effect.as(DROPPED),
          ),
        };
      }),
    }),
});
