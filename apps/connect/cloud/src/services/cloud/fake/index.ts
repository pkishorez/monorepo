import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Network } from '../../network/contract/index.ts';
import { Cloud } from '../contract/index.ts';

const CloudState = Schema.Struct({ down: Schema.Boolean });

class FakeCloud extends Context.Service<
  FakeCloud,
  { readonly down: Effect.Effect<boolean> }
>()('Connect/fake/Cloud') {}

export const cloud = Fake.make({
  name: 'cloud',
  state: CloudState,
  initial: { down: false },
  controls: {
    SetDown: Fake.control(
      CloudState,
      Schema.Struct({ down: Schema.Boolean }).annotate({
        description:
          'Makes Connect Cloud unreachable while down is true: every call the App makes to it fails, while this phone stays online.',
      }),
      ({ down }, state) => SubscriptionRef.set(state, { down }),
    ),
  },
  layer: (state) =>
    Layer.succeed(FakeCloud, {
      down: Effect.map(SubscriptionRef.get(state), ({ down }) => down),
    }),
});

export class CloudUnreachable extends Schema.TaggedError<CloudUnreachable>()(
  'CloudUnreachable',
  {},
) {}

export const reachableOnly = (inner: Cloud['Service']) =>
  Effect.gen(function* () {
    const { down } = yield* FakeCloud;
    const network = yield* Network;
    const online = yield* SubscriptionRef.make(true);
    yield* Effect.forkScoped(
      Stream.runForEach(network.online, (now) =>
        SubscriptionRef.set(online, now),
      ),
    );
    const unreachable = Effect.zipWith(
      down,
      SubscriptionRef.get(online),
      (isDown, isOnline) => isDown || !isOnline,
    );
    return new Proxy(inner, {
      get: (target, name, receiver) => {
        const call: unknown = Reflect.get(target, name, receiver);
        return typeof call !== 'function'
          ? call
          : (...args: ReadonlyArray<unknown>) =>
              Effect.flatMap(unreachable, (refused) =>
                refused
                  ? Effect.fail(new CloudUnreachable())
                  : (
                      call as (
                        ...given: ReadonlyArray<unknown>
                      ) => Effect.Effect<unknown>
                    )(...args),
              );
      },
    });
  });
